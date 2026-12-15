import { Brain, ChevronRight, Eye, Image, MessageSquare, Minus, Plus } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import type { ProviderModelDefinition } from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { Button } from '@renderer/ui/Button'
import { SearchField } from '@renderer/ui/Fields'
import { Modal } from '@renderer/ui/Modal'
import styles from '../SettingsPage.module.css'

export interface ProviderModelCatalogModalProps {
  open: boolean
  providerName: string
  catalog: ProviderModelDefinition[]
  selectedModelIds: string[]
  onChange: (selectedModelIds: string[]) => void
  onClose: () => void
}

const matchesModelTerms = (model: ProviderModelDefinition, terms: string[]): boolean => {
  const target =
    `${model.name} ${model.modelId} ${model.group} ${model.ownedBy ?? ''}`.toLocaleLowerCase()
  return terms.every((term) => target.includes(term))
}

const ProviderModelCatalogModal = ({
  open,
  providerName,
  catalog,
  selectedModelIds,
  onChange,
  onClose,
}: ProviderModelCatalogModalProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [visibleLimits, setVisibleLimits] = useState<Record<string, number>>({})
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set())
  const selected = useMemo(() => new Set(selectedModelIds), [selectedModelIds])
  const allCatalogModelsSelected =
    catalog.length > 0 && catalog.every((model) => selected.has(model.modelId))
  const terms = useMemo(
    () => deferredSearch.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean),
    [deferredSearch],
  )
  const groups = useMemo(() => {
    const grouped = new Map<string, ProviderModelDefinition[]>()
    for (const model of catalog) {
      if (!matchesModelTerms(model, terms)) continue
      const models = grouped.get(model.group) ?? []
      models.push(model)
      grouped.set(model.group, models)
    }
    return [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right))
  }, [catalog, terms])

  const renderCapabilities = (model: ProviderModelDefinition): React.JSX.Element => (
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

  const toggleModel = (modelId: string): void => {
    const next = new Set(selected)
    if (next.has(modelId)) next.delete(modelId)
    else next.add(modelId)
    onChange(catalog.filter((model) => next.has(model.modelId)).map((model) => model.modelId))
  }

  const toggleGroup = (models: ProviderModelDefinition[]): void => {
    const next = new Set(selected)
    const allSelected = models.every((model) => next.has(model.modelId))
    for (const model of models) {
      if (allSelected) next.delete(model.modelId)
      else next.add(model.modelId)
    }
    onChange(catalog.filter((model) => next.has(model.modelId)).map((model) => model.modelId))
  }

  const toggleCatalogSelection = (): void => {
    onChange(allCatalogModelsSelected ? [] : catalog.map((model) => model.modelId))
  }

  const toggleExpanded = (group: string): void => {
    setCollapsedGroups((current) => {
      const next = new Set(current)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })
  }

  const showMore = (group: string): void => {
    setVisibleLimits((limits) => ({ ...limits, [group]: (limits[group] ?? 60) + 100 }))
  }

  const close = (): void => {
    setSearch('')
    setCollapsedGroups(new Set())
    setVisibleLimits({})
    onClose()
  }

  return (
    <Modal
      open={open}
      width={760}
      title={t('providers.modelCatalogTitle', { provider: providerName })}
      onClose={close}
    >
      <div className={styles.catalogToolbar}>
        <SearchField
          value={search}
          placeholder={t('providers.searchCatalog')}
          ariaLabel={t('providers.searchCatalog')}
          onChange={setSearch}
        />
        <span>
          {t('providers.selectedModels', {
            selected: selectedModelIds.length,
            total: catalog.length,
          })}
        </span>
      </div>
      <div className={styles.catalogGroups}>
        <section className={styles.catalogProviderGroup}>
          <header>
            <div>
              <strong>{providerName}</strong>
              <span>{catalog.length}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={
                allCatalogModelsSelected
                  ? t('providers.deselectAllModels')
                  : t('providers.selectAllModels')
              }
              icon={allCatalogModelsSelected ? <Minus size={15} /> : <Plus size={15} />}
              onClick={toggleCatalogSelection}
            />
          </header>
        </section>
        {groups.length === 0 ? (
          <div className={styles.providerModelsEmpty}>{t('providers.noCatalogModels')}</div>
        ) : (
          groups.map(([group, models]) => {
            const expanded = !collapsedGroups.has(group) || terms.length > 0
            const allSelected = models.every((model) => selected.has(model.modelId))
            const limit = visibleLimits[group] ?? 60
            const visibleModels = expanded ? models.slice(0, limit) : []
            return (
              <section className={styles.catalogGroup} key={group}>
                <header>
                  <button type="button" onClick={() => toggleExpanded(group)}>
                    <ChevronRight className={expanded ? styles.expandedChevron : ''} size={16} />
                    <strong>{group}</strong>
                    <span>{models.length}</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={allSelected ? t('providers.removeGroup') : t('providers.addGroup')}
                    icon={allSelected ? <Minus size={15} /> : <Plus size={15} />}
                    onClick={() => toggleGroup(models)}
                  />
                </header>
                {visibleModels.map((model) => {
                  const added = selected.has(model.modelId)
                  return (
                    <article
                      className={added ? styles.catalogModelSelected : ''}
                      key={model.modelId}
                    >
                      <div>
                        <strong>{model.name}</strong>
                        <small>{model.modelId}</small>
                      </div>
                      {renderCapabilities(model)}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={added ? t('providers.removeModel') : t('providers.addModel')}
                        icon={added ? <Minus size={15} /> : <Plus size={15} />}
                        onClick={() => toggleModel(model.modelId)}
                      />
                    </article>
                  )
                })}
                {expanded && models.length > limit && (
                  <Button variant="ghost" block onClick={() => showMore(group)}>
                    {t('providers.showMore', { count: Math.min(100, models.length - limit) })}
                  </Button>
                )}
              </section>
            )
          })
        )}
      </div>
    </Modal>
  )
}

export default ProviderModelCatalogModal
