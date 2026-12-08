export type BringStage = 'fetching' | 'downloading' | 'cutting' | 'drawing'

const STAGES: Record<BringStage, string> = {
  fetching: 'Fetching',
  downloading: 'Downloading',
  cutting: 'Cutting out',
  drawing: 'Drawing',
}

export function pictureLabel(palette: string, ref: string): string {
  return `${palette}  ${ref}`
}

export function pictureBringing(
  stage: BringStage,
  label: string,
  detail: string | undefined,
  place: { at: number; of: number } | undefined,
): string {
  return `${STAGES[stage]} ${label}${detail ? `  ${detail}` : ''}${place ? `  ${place.at}/${place.of}` : ''}`
}

export function pictureBrought(label: string): string {
  return `  ▣ ${label}`
}

export function pictureFailed(label: string, reason: string): string {
  return `  ▢ ${label}, ${reason}`
}

export function pictureNoSite(site: string): string {
  return `no site called ${site}`
}

export function pictureGone(): string {
  return 'the post is gone'
}

export function pictureFiltered(): string {
  return 'outside your find filters (TTHEME_FIND_RATING and TTHEME_FIND_BLOCK)'
}

export function pictureTooLarge(): string {
  return 'too large to use'
}
