import { useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { updateSettings, type Settings } from "@/lib/api";
import {
  applyPreferences,
  type FontFamily,
  type FontSize,
  type LineSpacing,
} from "@/lib/preferences";

export function Preferences({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
}) {
  const [notice, setNotice] = useState("");

  async function savePreference(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    onChange(next);
    applyPreferences(next);
    try {
      await updateSettings(patch);
      setNotice("Preferences saved.");
    } catch {
      setNotice("Saved on this device only; the server didn’t respond.");
    }
  }

  return (
    <>
      <div className="preference-field">
        <Label htmlFor="theme">Dark theme</Label>
        <Switch
          id="theme"
          checked={settings.theme === "dark"}
          onCheckedChange={(on) => void savePreference({ theme: on ? "dark" : "light" })}
        />
      </div>
      <div className="preferences-grid">
        <div className="preference-field">
          <Label htmlFor="font-family">Font family</Label>
          <Select
            value={settings.font_family}
            onValueChange={(value) => {
              void savePreference({ font_family: value as FontFamily });
            }}
          >
            <SelectTrigger id="font-family" className="preference-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">System default</SelectItem>
              <SelectItem value="lexend">Lexend</SelectItem>
              <SelectItem value="atkinson">Atkinson Hyperlegible</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="preference-field">
          <Label>Text size</Label>
          <div className="segmented-control" role="group" aria-label="Text size">
            {(["sm", "md", "lg"] as const).map((size) => (
              <button
                key={size}
                type="button"
                className="segment-button"
                aria-pressed={settings.font_size === size}
                onClick={() => {
                  void savePreference({ font_size: size as FontSize });
                }}
              >
                {size === "sm" ? "Small" : size === "md" ? "Medium" : "Large"}
              </button>
            ))}
          </div>
        </div>

        <div className="preference-field">
          <Label htmlFor="line-spacing">Line spacing</Label>
          <Select
            value={settings.line_spacing}
            onValueChange={(value) => {
              void savePreference({ line_spacing: value as LineSpacing });
            }}
          >
            <SelectTrigger id="line-spacing" className="preference-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="relaxed">Relaxed</SelectItem>
              <SelectItem value="loose">Loose</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="preference-field motion-field">
          <div>
            <Label htmlFor="reduce-motion">Reduce motion</Label>
            <p>Turn off animation and transitions</p>
          </div>
          <Switch
            id="reduce-motion"
            checked={settings.reduce_motion}
            onCheckedChange={(checked) => {
              void savePreference({ reduce_motion: checked });
            }}
            aria-label="Reduce motion"
          />
        </div>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {notice}
      </p>
    </>
  );
}
