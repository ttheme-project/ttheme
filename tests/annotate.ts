const data = (text: string) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')

const property = (text: string) => data(text).replaceAll(':', '%3A').replaceAll(',', '%2C')

export function warn(title: string, message: string): void {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log(`::warning title=${property(title)}::${data(message)}`)
  }
}
