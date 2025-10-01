import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { ProjectProvider } from './context/ProjectContext';
import AppNavigator from './navigation/AppNavigator';

export default function App() {
  return (
    <ProjectProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </ProjectProvider>
  );
}
