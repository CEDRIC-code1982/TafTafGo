import { bootstrap } from './src/bootstrap';
import { HomeScreen } from './src/features/home/screens/HomeScreen';
import { ConfigErrorScreen } from './src/features/startup/screens/ConfigErrorScreen';
import { StateProvider } from './src/state';

const bootstrapResult = bootstrap();

export const App = () =>
  bootstrapResult.match(
    (context) => (
      <StateProvider services={context.services}>
        <HomeScreen />
      </StateProvider>
    ),
    (error) => <ConfigErrorScreen issues={error.issues} />,
  );
