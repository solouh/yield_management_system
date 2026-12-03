import { BATCH_STAGES } from './domain/stages'
import { BatchStatus, InspectionStatus, StorageType, type StageRecord } from './domain/types'
import type { BatchOverview } from './data/types'

export function stagesFromOverview(batch: BatchOverview): StageRecord[] {
  if (batch.status === BatchStatus.Completed) {
    return BATCH_STAGES.map((stage) => ({
      stage: stage.id,
      startedAt: batch.createdAt,
      completedAt: batch.completedAt ?? batch.updatedAt,
    }))
  }

  if (batch.currentStage == null) {
    return []
  }

  const openStarted = batch.currentStageStartedAt ?? batch.updatedAt
  return BATCH_STAGES.slice(0, batch.currentStage + 1).map((stage) => ({
    stage: stage.id,
    startedAt: openStarted,
    completedAt: stage.id === batch.currentStage ? null : openStarted,
  }))
}

export function inspectionLabel(status: InspectionStatus): string {
  switch (status) {
    case InspectionStatus.Passed:
      return 'Passed'
    case InspectionStatus.Segregated:
      return 'Segregated'
    case InspectionStatus.DeadOnArrival:
      return 'Dead on arrival'
    default:
      return 'Pending'
  }
}

export function storageLabel(storage: StorageType): string {
  switch (storage) {
    case StorageType.Frozen:
      return 'Frozen'
    case StorageType.Cured:
      return 'Cured'
    default:
      return 'Fresh'
  }
}

export function stageText(batch: BatchOverview): string {
  if (batch.currentStage != null) {
    return BATCH_STAGES.find((stage) => stage.id === batch.currentStage)?.label ?? 'Unknown'
  }

  return batch.status === BatchStatus.Completed ? 'Returned' : '—'
}
