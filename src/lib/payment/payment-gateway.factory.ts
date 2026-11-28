function isHttpUrl(value: string) {
  return URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol);
}

export function readSimulatorSettings() {
  const url = process.env.PAYMENT_URL;
  const apiKey = process.env.PAYMENT_API_KEY?.trim();

  if (!url || !isHttpUrl(url)) {
    throw new Error("PAYMENT_URL doit être une URL http(s) valide, ex. http://localhost:4010");
  }
  if (!apiKey) {
    throw new Error("PAYMENT_API_KEY est requise dans le .env");
  }

  return { url, apiKey };
}
