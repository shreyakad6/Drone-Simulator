import re

def fix_file(path, replacements):
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()
    for old, new in replacements:
        content = content.replace(old, new)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

# 1. App.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\App.tsx', [
    ("import { MissionReport } from './components/ui/MissionReport';\n", "")
])

# 2. AlgorithmComparison.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\ui\AlgorithmComparison.tsx', [
    ("<PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axis={false} />",
     "<PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />")
])

# 3. Dashboard.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\ui\Dashboard.tsx', [
    ("const { telemetry, weather, currentPath } = useDroneStore();",
     "const { telemetry } = useDroneStore();")
])

# 4. MissionPanel.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\ui\MissionPanel.tsx', [
    ("setEnvironment,", ""),
    ("status,", ""),
    ("const safestRoute = useDroneStore(state => state.safestRoute);", ""),
    ("const shortestRoute = useDroneStore(state => state.shortestRoute);", ""),
    ("const fastestRoute = useDroneStore(state => state.fastestRoute);", ""),
    ("const [errorMsg, setErrorMsg] = useState('');", "const [, setErrorMsg] = useState('');")
])

# 5. MissionReport.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\ui\MissionReport.tsx', [
    ("selectedRouteType,\n", ""),
    ("environment\n", "")
])

# 6. Scene.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\world\Scene.tsx', [
    ("cameraMode, \n", ""),
    ("cameraMode,\n", ""),
    ("<fogExp2 attach=\"fog\" color={fogColor} density={fogDensity} />",
     "<fogExp2 attach=\"fog\" args={[fogColor, fogDensity]} />")
])

# 7. SmartCity.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\world\SmartCity.tsx', [
    ("const { weather, timeOfDay } = useDroneStore();",
     "const { timeOfDay } = useDroneStore();"),
    ("const osmDataMemo = useMemo(() => {", "useMemo(() => {"),
    ("const windowMeshRef = useRef<THREE.InstancedMesh>(null);", ""),
    ("const streetLightMeshRef = useRef<THREE.InstancedMesh>(null);", ""),
    ("const opacityLights = useMemo(() => {", "useMemo(() => {")
])

# 8. WeatherEffects.tsx
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\components\world\WeatherEffects.tsx', [
    ("const [positions, velocities] = useMemo(() => {", "const [positions] = useMemo(() => {"),
    ("useFrame((state, delta) => {", "useFrame((_state, delta) => {")
])

# 9. useDroneStore.ts
fix_file(r'c:\Users\Admin\Desktop\newdrone\frontend\src\store\useDroneStore.ts', [
    ("set((state) => ({ selectedAlgorithm: algoId }))", "set(() => ({ selectedAlgorithm: algoId }))"),
    ("set((state) => ({ hitlState: { ...get().hitlState, isManualOverride: active } }))", "set(() => ({ hitlState: { ...get().hitlState, isManualOverride: active } }))")
])
