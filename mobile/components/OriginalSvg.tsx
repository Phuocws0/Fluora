import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { SvgXml } from "react-native-svg";

/** Render the bundled SVG unchanged, including its original root dimensions. */
export function OriginalSvg({ source, fallback = null }: { source: number; fallback?: ReactNode }) {
  const [loaded, setLoaded] = useState<{ source: number; xml: string | null; failed: boolean } | null>(null);
  useEffect(() => {
    let active = true;
    async function read() {
      const asset = Asset.fromModule(source);
      await asset.downloadAsync();
      // Native fetch cannot read file:// URLs. Read the original file through Expo instead.
      if (Platform.OS !== "web") return new File(asset.localUri ?? asset.uri).text();
      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error("Bundled SVG unavailable");
      return response.text();
    }
    void read().then(xml => {
      if (active) setLoaded({ source, xml, failed: false });
    }).catch((error: unknown) => {
      if (active) {
        if (__DEV__) console.warn("Could not load bundled SVG", error);
        setLoaded({ source, xml: null, failed: true });
      }
    });
    return () => { active = false; };
  }, [source]);
  if (loaded?.source !== source) return null;
  if (loaded.failed || !loaded.xml) return fallback;
  return <SvgXml xml={loaded.xml} onError={error => {
    if (__DEV__) console.warn("Could not render bundled SVG", error);
    setLoaded(current => current?.source === source ? { source, xml: null, failed: true } : current);
  }} />;
}
