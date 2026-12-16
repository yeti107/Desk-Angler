import type { MusicVolumes } from "../useMenuMusic";

type SoundSettingsProps = {
  volumes: MusicVolumes;
  onChange: (volumes: MusicVolumes) => void;
};

const SLIDERS: { key: keyof MusicVolumes; label: string }[] = [
  { key: "theme", label: "Music" },
  { key: "ambience", label: "Ambience" },
];

// The menu music's volume sliders, on the Settings pages. 100% is each
// track's loudest (MAX_VOLUMES in useMenuMusic). 0-100 on screen,
// 0-1 in the volumes.
function SoundSettings({ volumes, onChange }: SoundSettingsProps) {
  return (
    <div className="settings sound-settings">
      <h2>Sound</h2>
      {SLIDERS.map(({ key, label }) => {
        const percent = Math.round(volumes[key] * 100);
        return (
          <label key={key} className="sound-slider">
            <span>{label}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={percent}
              onChange={(event) =>
                onChange({ ...volumes, [key]: Number(event.target.value) / 100 })
              }
            />
            <span className="sound-value">{percent}%</span>
          </label>
        );
      })}
    </div>
  );
}

export default SoundSettings;
