import { Tabs } from "expo-router";
import { GardenNavigation, gardenTabs } from "../../features/shared/garden-navigation";
import { t, useAppLanguage } from "../../features/i18n/i18n";

export default function TabLayout() {
  useAppLanguage();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <GardenNavigation
          floating
          active={state.routes[state.index].name}
          onPress={tab => {
            const route = state.routes.find(candidate => candidate.name === tab.name);
            if (!route) return;
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!event.defaultPrevented && state.routes[state.index].key !== route.key) navigateToTab(route.key);
          }}
          onLongPress={tab => {
            const route = state.routes.find(candidate => candidate.name === tab.name);
            if (route) emitter.emit({ type: "tabLongPress", target: route.key });
          }}
        />
      )}
    >
      {gardenTabs.map(tab => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: t(tab.label) }} />)}
    </Tabs>
  );
}
