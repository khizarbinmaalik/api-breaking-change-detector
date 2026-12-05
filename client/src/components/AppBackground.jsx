import DotField from './reactbits/DotField';

// One fixed, non-interactive layer behind every signed-in page. It is mounted once in App,
// so it keeps running while you move between pages. DotField listens to the window for the pointer.
export default function AppBackground() {
  return (
    <div className="app-bg" aria-hidden="true">
      <DotField
        dotRadius={1.4}
        dotSpacing={16}
        gradientFrom="#3b5bff"
        gradientTo="#2ee6d6"
        glowColor="#8aa2ff"
        glowRadius={200}
        baseOpacity={0.32}
        bulgeStrength={0.5}
        cursorRadius={260}
        holdToZoom={false}
        maxDevicePixelRatio={1.5}
      />
    </div>
  );
}
