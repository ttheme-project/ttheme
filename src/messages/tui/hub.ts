export function hubTitle(tab: 'preview' | 'browse' | 'config'): string {
  return tab === 'preview' ? 'Preview' : tab === 'browse' ? 'Browse' : 'Config'
}
