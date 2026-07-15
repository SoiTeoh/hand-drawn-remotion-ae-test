const hashString = (value: string) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
};

export const getJitter = (seed: string, frame: number, amplitude: number) => {
  const base = hashString(seed) % 360;
  return {
    x: Math.sin((frame + base) * 0.21) * amplitude,
    y: Math.cos((frame + base * 1.7) * 0.17) * amplitude,
    rotate: Math.sin((frame + base * 0.7) * 0.11) * amplitude * 0.6,
  };
};
