export function donationsEnabled() {
  return /^(1|true|on|yes|y|t)$/i.test(process.env.DONATIONS_ENABLED?.trim() ?? "");
}
