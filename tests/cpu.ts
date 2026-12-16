export function cpuClock(): () => number {
  const from = process.cpuUsage()

  return () => {
    const { user, system } = process.cpuUsage(from)

    return (user + system) / 1000
  }
}
