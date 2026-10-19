import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import ForecastScreen from '../screens/ForecastScreen';
import SeasonScreen from '../screens/SeasonScreen';
import SettingsScreen from '../screens/SettingsScreen';
import FloatingTabBar from './FloatingTabBar';
import HiddenWhenCovered from './HiddenWhenCovered';

export type MainTabsParamList = {
  Home: { openUpdate?: number } | undefined; // openUpdate: a new value opens the Update sheet (a reminder tap)
  Forecast: undefined;
  Season: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

export default function TabNavigator() {
  return (
    <HiddenWhenCovered>
      <Tab.Navigator
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Forecast" component={ForecastScreen} />
        <Tab.Screen name="Season" component={SeasonScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </HiddenWhenCovered>
  );
}
