import React from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {FeedbackProvider} from './src/components/common';
import {RootNavigator} from './src/navigation/RootNavigator';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <FeedbackProvider>
          <StatusBar barStyle="dark-content" />
          <RootNavigator />
        </FeedbackProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default App;
