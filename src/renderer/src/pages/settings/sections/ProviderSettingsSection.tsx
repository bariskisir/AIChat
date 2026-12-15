import {
  Brain,
  Copy,
  Eye,
  GripVertical,
  Image,
  ListRestart,
  LogIn,
  LogOut,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  PROVIDER_TYPES,
  type ModelDescriptor,
  type ProviderAuthStatus,
  type ProviderConnectionInput,
  type ProviderInput,
  type ProviderModelDefinition,
  type ProviderSummary,
  type ProviderType,
  type ProviderUsageState,
} from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { AlertBanner, ProgressBar } from '@renderer/ui/Feedback'
import { NumberField, SecretField, TextField } from '@renderer/ui/Fields'
import { Modal } from '@renderer/ui/Modal'
import { SelectField } from '@renderer/ui/SelectField'
import { Switch } from '@renderer/ui/Switch'
import { useToast } from '@renderer/ui/Toast'
import { formatMonthDayTime } from '@renderer/utils/formatters'
import ProviderModelCatalogModal from './ProviderModelCatalogModal'
import styles from '../SettingsPage.module.css'

const logger = createLogger('ProviderSettings')

interface ProviderFormValues {
  type: ProviderType
  name: string
  baseUrl: string
  batchUrl: string
  batchPollIntervalSeconds: number
  batchModelRegex: string
  apiKey: string
  customHeadersJson: string
}

const EMPTY_PROVIDER_FORM: ProviderFormValues = {
  type: 'openai-compatible',
  name: '',
  baseUrl: '',
  batchUrl: '',
  batchPollIntervalSeconds: 30,
  batchModelRegex: 'batch',
  apiKey: '',
  customHeadersJson: '',
}

const BATCH_POLL_INTERVAL_LIMITS = { min: 1, max: 3600 } as const

const parseCustomHeadersJson = (value: string): Record<string, string> | null => {
  let parsed: unknown
  try {
    parsed = JSON.parse(value) as unknown
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const entries = Object.entries(parsed as Record<string, unknown>)
  if (entries.length === 0) return {}
  const valid = entries.every(
    ([key, item]) => key.trim().length > 0 && typeof item === 'string' && item.trim().length > 0,
  )
  if (!valid) return null
  return Object.fromEntries(entries) as Record<string, string>
}

const containsNonAscii = (text: string): boolean =>
  [...text].some((char) => char.charCodeAt(0) > 0xff)

const manualModelGroup = (modelId: string, providerName: string): string => {
  const pathGroup = modelId.includes('/') ? modelId.split('/')[0]?.trim() : ''
  return (pathGroup || providerName.trim() || 'Manual').slice(0, 200)
}

const ProviderAuthPanel = ({
  providerId,
  type,
}: {
  providerId: string
  type: ProviderType
}): React.JSX.Element | null => {
  const { t } = useTranslation()
  const { showError } = useToast()
  const [status, setStatus] = useState<ProviderAuthStatus | null>(null)
  const [usage, setUsage] = useState<ProviderUsageState | null>(null)
  const [loading, setLoading] = useState(false)
  const [usageLoading, setUsageLoading] = useState(false)
  const wasSignedIn = useRef(false)

  const loadStatus = useCallback(async (): Promise<void> => {
    try {
      setStatus(await window.app.getProviderAuthStatus(providerId, type))
    } catch (error) {
      logger.error('Provider auth status could not be loaded.', error)
    }
  }, [providerId, type])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (type !== 'chatgpt' && type !== 'claude-web') return
    if (!status?.signingIn) return
    const timer = setInterval(() => {
      void window.app.getProviderAuthStatus(providerId, type).then((next) => {
        setStatus(next)
        if (!next.signingIn) clearInterval(timer)
      })
    }, 2_000)
    return () => clearInterval(timer)
  }, [providerId, type, status?.signingIn])

  const signIn = async (): Promise<void> => {
    setLoading(true)
    try {
      await window.app.startProviderSignIn(providerId, type)
      await loadStatus()
    } catch (error) {
      logger.error('Provider sign-in could not be started.', error)
      showError(t('providers.signInFailed'))
    } finally {
      setLoading(false)
    }
  }

  const signOut = async (): Promise<void> => {
    setLoading(true)
    try {
      await window.app.signOutProvider(providerId, type)
      setStatus(null)
      setUsage(null)
      await loadStatus()
    } catch (error) {
      logger.error('Provider sign-out failed.', error)
      showError(t('providers.signOutFailed'))
    } finally {
      setLoading(false)
    }
  }

  const fetchUsage = useCallback(
    async (silent = false): Promise<void> => {
      setUsageLoading(true)
      try {
        setUsage(await window.app.fetchProviderUsage(providerId))
      } catch (error) {
        logger.error('Provider usage could not be loaded.', error)
        if (!silent) showError(t('providers.usageFailed'))
      } finally {
        setUsageLoading(false)
      }
    },
    [providerId, showError, t],
  )

  useEffect(() => {
    if (type !== 'chatgpt') {
      wasSignedIn.current = false
      return
    }
    const signedIn = Boolean(status?.signedIn)
    if (signedIn && !wasSignedIn.current) {
      wasSignedIn.current = true
      void fetchUsage(true)
    } else if (!signedIn) {
      wasSignedIn.current = false
    }
  }, [type, status?.signedIn, fetchUsage])

  if (type === 'openai-compatible') return null

  return (
    <section className={styles.providerAuthPanel}>
      <header>
        <strong>{t('providers.authTitle')}</strong>
        <span
          className={`${styles.providerAuthBadge} ${
            status?.signedIn ? styles.providerAuthBadgeOn : ''
          }`}
        >
          {status?.signedIn ? t('providers.signedIn') : t('providers.signedOut')}
        </span>
      </header>
      <p className={styles.providerAuthHint}>
        {t('providers.authHint', { type: t(`providers.types.${type}`) })}
      </p>
      {status?.signedIn && (
        <div className={styles.providerAuthDetails}>
          {status.accountEmail && (
            <span>
              {t('providers.account')}: {status.accountEmail}
            </span>
          )}
          {status.plan && (
            <span>
              {t('providers.plan')}: {status.plan}
            </span>
          )}
          {type === 'chatgpt' && (
            <span>
              {t('providers.refreshToken')}:{' '}
              {status.hasRefreshToken
                ? t('providers.refreshTokenYes')
                : t('providers.refreshTokenNo')}
            </span>
          )}
        </div>
      )}
      <div className={styles.providerAuthActions}>
        {status?.signedIn ? (
          <Button
            size="sm"
            icon={<LogOut size={13} />}
            loading={loading}
            onClick={() => void signOut()}
          >
            {t('providers.signOut')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="primary"
            icon={<LogIn size={13} />}
            loading={Boolean(loading || status?.signingIn)}
            onClick={() => void signIn()}
          >
            {t('providers.signIn')}
          </Button>
        )}
        {type === 'chatgpt' && status?.signedIn && (
          <Button
            size="sm"
            icon={<RefreshCw size={13} />}
            loading={usageLoading}
            onClick={() => void fetchUsage()}
          >
            {t('providers.fetchUsage')}
          </Button>
        )}
      </div>
      {usage && usage.windows.length > 0 && (
        <div className={styles.providerUsageList}>
          {usage.windows.map((window) => (
            <div key={window.label} className={styles.providerUsageRow}>
              <div>
                <span>
                  {t('providers.usageWindow', { label: window.label, percent: window.percent })}
                </span>
                {window.resetAt > 0 && (
                  <small>
                    {t('providers.resetsAt')} {formatMonthDayTime(window.resetAt)}
                  </small>
                )}
              </div>
              <ProgressBar percent={window.percent} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

const ProviderSettingsSection = (): React.JSX.Element => {
  const providersSnapshot = useAppSelector((state) => state.providers)
  const providers = providersSnapshot.providers
  const { t } = useTranslation()
  const { showError, showSuccess } = useToast()
  const formRef = useRef<HTMLFormElement>(null)
  const manualFormRef = useRef<HTMLFormElement>(null)
  const [formValues, setFormValues] = useState<ProviderFormValues>(EMPTY_PROVIDER_FORM)
  const [manualModelName, setManualModelName] = useState('')
  const [manualModelId, setManualModelId] = useState('')
  const [editing, setEditing] = useState<ProviderSummary | null | 'new'>(null)
  const [catalogModels, setCatalogModels] = useState<ProviderModelDefinition[]>([])
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([])
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [manualModelOpen, setManualModelOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [loadingEditorId, setLoadingEditorId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [draggedProviderId, setDraggedProviderId] = useState<string | null>(null)
  const [dragOverProviderId, setDragOverProviderId] = useState<string | null>(null)
  const editingProvider = editing === 'new' ? null : editing
  const isEditingOpenRouter = editingProvider?.id === 'openrouter'
  const selectedType = formValues.type
  const selectedModels = useMemo(() => {
    const selected = new Set(selectedModelIds)
    return catalogModels.filter((model) => selected.has(model.modelId))
  }, [catalogModels, selectedModelIds])
  const selectedGroups = useMemo(() => {
    const grouped = new Map<string, ProviderModelDefinition[]>()
    for (const model of selectedModels) {
      const models = grouped.get(model.group) ?? []
      models.push(model)
      grouped.set(model.group, models)
    }
    return [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right))
  }, [selectedModels])

  const updateForm = <K extends keyof ProviderFormValues>(
    key: K,
    value: ProviderFormValues[K],
  ): void => {
    setFormValues((current) => ({ ...current, [key]: value }))
  }

  const beginAdd = (): void => {
    setFormValues({ ...EMPTY_PROVIDER_FORM })
    setCatalogModels([])
    setSelectedModelIds([])
    setCatalogOpen(false)
    setManualModelOpen(false)
    setEditing('new')
  }

  const beginEdit = async (provider: ProviderSummary): Promise<void> => {
    setLoadingEditorId(provider.id)
    try {
      const data = await window.app.getProviderEditorData(provider.id)
      setFormValues({
        type: data.type,
        name: data.name,
        baseUrl: data.baseUrl ?? '',
        batchUrl: data.batchUrl ?? '',
        batchPollIntervalSeconds: data.batchPollIntervalSeconds ?? 30,
        batchModelRegex: data.batchModelRegex ?? 'batch',
        apiKey: data.apiKey ?? '',
        customHeadersJson:
          data.customHeaders && Object.keys(data.customHeaders).length > 0
            ? JSON.stringify(data.customHeaders)
            : '',
      })
      setCatalogModels(data.catalogModels)
      setSelectedModelIds(data.selectedModelIds)
      setCatalogOpen(false)
      setManualModelOpen(false)
      setEditing(provider)
    } catch (error) {
      logger.error('Provider editor data could not be loaded.', error)
      showError(t('errors.generic'))
    } finally {
      setLoadingEditorId(null)
    }
  }

  const readConnectionValues = (): ProviderConnectionInput | null => {
    const customHeaders = formValues.customHeadersJson.trim()
      ? parseCustomHeadersJson(formValues.customHeadersJson)
      : {}
    if (customHeaders === null) {
      showError(t('providers.customHeadersInvalid'))
      return null
    }
    if (
      Object.entries(customHeaders).some(
        ([key, value]) => containsNonAscii(key) || containsNonAscii(value),
      )
    ) {
      showError(t('providers.customHeadersInvalid'))
      return null
    }
    return {
      ...(editingProvider ? { id: editingProvider.id } : {}),
      type: formValues.type,
      name: formValues.name,
      ...(formValues.baseUrl ? { baseUrl: formValues.baseUrl } : {}),
      ...(isEditingOpenRouter && formValues.batchUrl ? { batchUrl: formValues.batchUrl } : {}),
      ...(isEditingOpenRouter && formValues.batchPollIntervalSeconds
        ? { batchPollIntervalSeconds: formValues.batchPollIntervalSeconds }
        : {}),
      ...(isEditingOpenRouter && formValues.batchModelRegex
        ? { batchModelRegex: formValues.batchModelRegex }
        : {}),
      ...(formValues.apiKey ? { apiKey: formValues.apiKey } : {}),
      ...(Object.keys(customHeaders).length > 0 ? { customHeaders } : {}),
    }
  }

  const validateForm = (): boolean => formRef.current?.reportValidity() ?? false

  const saveProvider = async (): Promise<void> => {
    if (saving) return
    if (!validateForm()) return
    const connection = readConnectionValues()
    if (!connection) return
    if (connection.apiKey && containsNonAscii(connection.apiKey)) {
      showError(t('providers.apiKeyInvalid'))
      return
    }
    setSaving(true)
    try {
      const input: ProviderInput = {
        ...connection,
        catalogModels,
        selectedModelIds,
      }
      appStore.setProviders(await window.app.saveProvider(input))
      setEditing(null)
      showSuccess(t('providers.saved'))
    } catch (error) {
      logger.error('Provider could not be saved.', error)
      showError(
        selectedType === 'chatgpt' || selectedType === 'claude-web'
          ? error instanceof Error
            ? error.message
            : t('providers.saveFailed')
          : t('providers.saveFailed'),
      )
    } finally {
      setSaving(false)
    }
  }

  const fetchModelList = async (): Promise<void> => {
    if (!validateForm()) return
    const connection = readConnectionValues()
    if (!connection) return
    setFetching(true)
    try {
      const fetched = await window.app.fetchProviderCatalog(connection)
      const fetchedIds = new Set(fetched.map((model) => model.modelId))
      setCatalogModels(fetched)
      setSelectedModelIds((ids) => ids.filter((id) => fetchedIds.has(id)))
      setCatalogOpen(true)
      showSuccess(t('providers.modelsRefreshed'))
    } catch (error) {
      logger.error('Provider models could not be fetched.', error)
      if (selectedType === 'chatgpt' || selectedType === 'claude-web') {
        const hint =
          editingProvider === null
            ? t('providers.authNeedsSave')
            : error instanceof Error
              ? error.message
              : t('providers.authNeedsSave')
        showError(hint)
      } else {
        showError(t('providers.fetchFailed'))
      }
    } finally {
      setFetching(false)
    }
  }

  const beginManualModelAdd = (): void => {
    setManualModelName('')
    setManualModelId('')
    setManualModelOpen(true)
  }

  const addManualModel = async (): Promise<void> => {
    if (manualFormRef.current?.reportValidity() === false) return
    const name = manualModelName.trim()
    const modelId = manualModelId.trim()
    if (!name || !modelId) return
    setCatalogModels((models) => {
      const existing = models.find((model) => model.modelId === modelId)
      if (existing) {
        return models.map((model) => (model.modelId === modelId ? { ...model, name } : model))
      }
      return [
        ...models,
        {
          modelId,
          name,
          group: manualModelGroup(modelId, formValues.name),
          capabilities: {
            chat: true,
            vision: false,
            imageGeneration: false,
            reasoning: false,
          },
        },
      ]
    })
    setSelectedModelIds((ids) => (ids.includes(modelId) ? ids : [...ids, modelId]))
    setManualModelOpen(false)
    showSuccess(t('providers.manualModelAdded'))
  }

  const copyApiKey = async (): Promise<void> => {
    if (!formValues.apiKey) return
    await navigator.clipboard.writeText(formValues.apiKey)
    showSuccess(t('providers.apiKeyCopied'))
  }

  const setProviderEnabled = async (provider: ProviderSummary, enabled: boolean): Promise<void> => {
    setTogglingId(provider.id)
    try {
      appStore.setProviders(await window.app.setProviderEnabled(provider.id, enabled))
    } catch (error) {
      logger.error('Provider enabled state could not be changed.', error)
      showError(t('errors.generic'))
    } finally {
      setTogglingId(null)
    }
  }

  const deleteProvider = async (provider: ProviderSummary): Promise<void> => {
    if (provider.builtin) return
    try {
      appStore.setProviders(await window.app.deleteProvider(provider.id))
    } catch (error) {
      logger.error('Custom provider could not be deleted.', error)
      showError(t('errors.generic'))
    }
  }

  const reorderProvider = (sourceId: string, targetId: string): void => {
    if (sourceId === targetId) return
    const ids = providers.map((provider) => provider.id)
    const sourceIndex = ids.indexOf(sourceId)
    const targetIndex = ids.indexOf(targetId)
    if (sourceIndex < 0 || targetIndex < 0) return
    ids.splice(sourceIndex, 1)
    ids.splice(targetIndex, 0, sourceId)
    const previous = providersSnapshot
    const byId = new Map(providers.map((provider) => [provider.id, provider]))
    const reordered = ids
      .map((id) => byId.get(id))
      .filter((provider): provider is ProviderSummary => provider !== undefined)
    appStore.setProviders({ ...previous, providers: reordered })
    void window.app
      .reorderProviders(ids)
      .then((saved) => appStore.setProviders(saved))
      .catch((error) => {
        logger.error('Provider order could not be saved.', error)
        appStore.setProviders(previous)
        showError(t('errors.generic'))
      })
  }

  const removeSelectedModel = (modelId: string): void => {
    setSelectedModelIds((ids) => ids.filter((id) => id !== modelId))
  }

  const removeSelectedGroup = (group: string): void => {
    const groupIds = new Set(
      catalogModels.filter((model) => model.group === group).map((model) => model.modelId),
    )
    setSelectedModelIds((ids) => ids.filter((id) => !groupIds.has(id)))
  }

  const renderCapabilities = (
    model: ProviderModelDefinition | ModelDescriptor,
  ): React.JSX.Element => (
    <span className={styles.providerModelCapabilities}>
      {model.capabilities.chat && (
        <span>
          <MessageSquare size={11} /> {t('chat.capabilities.chat')}
        </span>
      )}
      {model.capabilities.vision && (
        <span>
          <Eye size={11} /> {t('chat.capabilities.vision')}
        </span>
      )}
      {model.capabilities.reasoning && (
        <span>
          <Brain size={11} /> {t('chat.capabilities.reasoning')}
        </span>
      )}
      {model.capabilities.imageGeneration && (
        <span>
          <Image size={11} /> {t('chat.capabilities.image')}
        </span>
      )}
    </span>
  )

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('providers.title')}</h1>
          <p>{t('providers.description')}</p>
        </div>
        <div className={styles.pageHeaderActions}>
          <Button variant="primary" icon={<Plus size={15} />} onClick={beginAdd}>
            {t('providers.add')}
          </Button>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.providerList}>
          {providers.map((provider) => (
            <article
              key={provider.id}
              className={`${styles.providerCard} ${
                draggedProviderId === provider.id ? styles.providerDragging : ''
              } ${dragOverProviderId === provider.id ? styles.providerDragOver : ''}`}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', provider.id)
                setDraggedProviderId(provider.id)
              }}
              onDragOver={(event) => {
                if (!draggedProviderId || draggedProviderId === provider.id) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setDragOverProviderId(provider.id)
              }}
              onDragLeave={() =>
                setDragOverProviderId((current) => (current === provider.id ? null : current))
              }
              onDrop={(event) => {
                event.preventDefault()
                const sourceId = draggedProviderId ?? event.dataTransfer.getData('text/plain')
                if (sourceId) reorderProvider(sourceId, provider.id)
                setDraggedProviderId(null)
                setDragOverProviderId(null)
              }}
              onDragEnd={() => {
                setDraggedProviderId(null)
                setDragOverProviderId(null)
              }}
            >
              <GripVertical className={styles.providerDragHandle} size={17} />
              <div className={styles.providerIdentity}>
                <strong>{provider.name}</strong>
                <span>{t(`providers.types.${provider.type}`)}</span>
              </div>
              <Switch
                checked={provider.enabled}
                disabled={togglingId === provider.id}
                ariaLabel={t('providers.enabled')}
                onChange={(enabled) => void setProviderEnabled(provider, enabled)}
              />
              <span className={styles.providerModelCount}>
                {t('providers.modelCount', { count: provider.modelCount })}
              </span>
              <Button
                variant="ghost"
                loading={loadingEditorId === provider.id}
                aria-label={t('common.edit')}
                icon={<Settings2 size={15} />}
                onClick={() => void beginEdit(provider)}
              />
              <Button
                variant="ghost"
                disabled={provider.builtin}
                aria-label={t('common.delete')}
                icon={<Trash2 size={15} />}
                onClick={() => void deleteProvider(provider)}
              />
            </article>
          ))}
        </div>
      </section>
      <Modal
        open={editing !== null}
        width={720}
        title={editing === 'new' ? t('providers.addTitle') : t('providers.editTitle')}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button disabled={saving} onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" loading={saving} onClick={() => void saveProvider()}>
              {t('providers.save')}
            </Button>
          </>
        }
      >
        {selectedType === 'claude-web' && (
          <div className={styles.providerThirdPartyWarning}>
            <AlertBanner tone="warning">{t('providers.claudeWebThirdPartyWarning')}</AlertBanner>
          </div>
        )}
        <form
          ref={formRef}
          className={styles.providerForm}
          onSubmit={(event) => {
            event.preventDefault()
            void saveProvider()
          }}
        >
          <div className={styles.formRow}>
            <span className={styles.formLabel}>{t('providers.type')}</span>
            <div className={styles.formControl}>
              <SelectField
                value={formValues.type}
                disabled={editing !== 'new'}
                ariaLabel={t('providers.type')}
                options={PROVIDER_TYPES.map((type) => ({
                  value: type,
                  label: t(`providers.types.${type}`),
                }))}
                onChange={(type: ProviderType) => updateForm('type', type)}
              />
            </div>
          </div>
          <div className={styles.formRow}>
            <span className={styles.formLabel}>{t('providers.name')}</span>
            <div className={styles.formControl}>
              <TextField
                value={formValues.name}
                required
                maxLength={100}
                onChange={(value) => updateForm('name', value)}
              />
            </div>
          </div>
          {selectedType === 'openai-compatible' && (
            <>
              <div className={styles.formRow}>
                <span className={styles.formLabel}>{t('providers.baseUrl')}</span>
                <div className={styles.formControl}>
                  <TextField
                    value={formValues.baseUrl}
                    type="url"
                    required
                    placeholder={t('providers.baseUrlPlaceholder')}
                    onChange={(value) => updateForm('baseUrl', value)}
                  />
                </div>
              </div>
              {isEditingOpenRouter && (
                <>
                  <div className={styles.formRow}>
                    <span className={styles.formLabel}>{t('providers.batchUrl')}</span>
                    <div className={styles.formControl}>
                      <TextField
                        value={formValues.batchUrl}
                        type="url"
                        placeholder={t('providers.batchUrlPlaceholder')}
                        onChange={(value) => updateForm('batchUrl', value)}
                      />
                    </div>
                  </div>
                  <div className={styles.formRow}>
                    <span className={styles.formLabel}>{t('models.batchPollInterval')}</span>
                    <div className={styles.formControl}>
                      <NumberField
                        className={styles.durationInput}
                        value={formValues.batchPollIntervalSeconds}
                        min={BATCH_POLL_INTERVAL_LIMITS.min}
                        max={BATCH_POLL_INTERVAL_LIMITS.max}
                        ariaLabel={t('models.batchPollInterval')}
                        onChange={(value) => updateForm('batchPollIntervalSeconds', value)}
                      />
                      <span className={styles.durationUnit}>{t('models.seconds')}</span>
                    </div>
                  </div>
                  <div className={styles.formRow}>
                    <span className={styles.formLabel}>{t('models.batchModelRegex')}</span>
                    <div className={styles.formControl}>
                      <TextField
                        value={formValues.batchModelRegex}
                        required
                        onChange={(value) => updateForm('batchModelRegex', value)}
                      />
                    </div>
                  </div>
                </>
              )}
              <div className={styles.formRow}>
                <span className={styles.formLabel}>{t('providers.apiKey')}</span>
                <div className={styles.formControl}>
                  <SecretField
                    className={styles.apiKeyField}
                    value={formValues.apiKey}
                    onChange={(value) => updateForm('apiKey', value)}
                  />
                  <Button
                    variant="ghost"
                    aria-label={t('providers.copyApiKey')}
                    icon={<Copy size={15} />}
                    onClick={() => void copyApiKey()}
                  />
                </div>
              </div>
              <div className={styles.formRow}>
                <span className={styles.formLabel}>{t('providers.customHeaders')}</span>
                <div className={styles.formControl}>
                  <TextField
                    value={formValues.customHeadersJson}
                    placeholder='{"User-Agent": "opencode"}'
                    onChange={(value) => updateForm('customHeadersJson', value)}
                  />
                </div>
              </div>
            </>
          )}
        </form>
        {selectedType !== 'openai-compatible' &&
          (editingProvider ? (
            <ProviderAuthPanel providerId={editingProvider.id} type={selectedType} />
          ) : (
            <section className={styles.providerAuthPanel}>
              <p className={styles.providerAuthHint}>{t('providers.authNeedsSave')}</p>
            </section>
          ))}
        <section className={styles.providerModelsSection}>
          <header>
            <div>
              <strong>{t('providers.models')}</strong>
              <span>{t('providers.modelCount', { count: selectedModels.length })}</span>
            </div>
            <div className={styles.providerModelsActions}>
              <Button
                icon={<ListRestart size={14} />}
                loading={fetching}
                onClick={() => void fetchModelList()}
              >
                {t('providers.fetchModelList')}
              </Button>
              {selectedType === 'openai-compatible' && (
                <Button
                  variant="ghost"
                  aria-label={t('providers.manualModel')}
                  title={t('providers.manualModel')}
                  icon={<Plus size={14} />}
                  onClick={beginManualModelAdd}
                />
              )}
            </div>
          </header>
          <div className={styles.selectedModelGroups}>
            {selectedGroups.length === 0 ? (
              <div className={styles.providerModelsEmpty}>{t('providers.noSelectedModels')}</div>
            ) : (
              selectedGroups.map(([group, models]) => (
                <section key={group}>
                  <header>
                    <strong>{group}</strong>
                    <span>{models.length}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t('providers.removeGroup')}
                      icon={<Minus size={14} />}
                      onClick={() => removeSelectedGroup(group)}
                    />
                  </header>
                  {models.map((model) => (
                    <article key={model.modelId}>
                      <div>
                        <strong>{model.name}</strong>
                        <small>{model.modelId}</small>
                      </div>
                      {renderCapabilities(model)}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t('providers.removeModel')}
                        icon={<Minus size={13} />}
                        onClick={() => removeSelectedModel(model.modelId)}
                      />
                    </article>
                  ))}
                </section>
              ))
            )}
          </div>
        </section>
      </Modal>
      <Modal
        open={manualModelOpen}
        width={560}
        title={t('providers.manualModelTitle')}
        onClose={() => setManualModelOpen(false)}
        footer={
          <>
            <Button onClick={() => setManualModelOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => void addManualModel()}>
              {t('providers.addModel')}
            </Button>
          </>
        }
      >
        <form
          ref={manualFormRef}
          className={styles.manualModelForm}
          onSubmit={(event) => {
            event.preventDefault()
            void addManualModel()
          }}
        >
          <div className={styles.formRow}>
            <span className={styles.formLabel}>{t('providers.modelName')}</span>
            <div className={styles.formControl}>
              <TextField
                value={manualModelName}
                required
                maxLength={500}
                onChange={setManualModelName}
              />
            </div>
          </div>
          <div className={styles.formRow}>
            <span className={styles.formLabel}>{t('providers.modelId')}</span>
            <div className={styles.formControl}>
              <TextField
                value={manualModelId}
                required
                maxLength={500}
                onChange={setManualModelId}
              />
            </div>
          </div>
        </form>
      </Modal>
      <ProviderModelCatalogModal
        open={catalogOpen}
        providerName={editingProvider?.name ?? formValues.name}
        catalog={catalogModels}
        selectedModelIds={selectedModelIds}
        onChange={setSelectedModelIds}
        onClose={() => setCatalogOpen(false)}
      />
    </>
  )
}

export default ProviderSettingsSection
