import { useRoute, navigate } from './router';
import { AppProvider, useApp } from './store';
import { Home } from './screens/Home';
import { Lab } from './screens/Lab';
import { IcuList, IcuRun } from './screens/Icu';
import { Debrief } from './screens/Debrief';
import { Review } from './screens/Review';
import { Register } from './screens/Register';
import { Mdo } from './screens/Mdo';
import { OkSim } from './screens/Ok';
import { DienstScherm } from './screens/Dienst';
import { scenarioById } from '@dsim/content';
import { TrainingBanner } from './ui';
import { RotateHint } from './screens/installApp';

function Router() {
  const route = useRoute();
  const { setDemo } = useApp();
  const startDemo = () => {
    const now = Date.now();
    setDemo({ active: true, step: 'lab', startedAt: now, stepStartedAt: now });
    navigate('lab');
  };
  switch (route.name) {
    case 'lab':
      return <Lab />;
    case 'ic': {
      const id = route.params[0];
      return id && scenarioById(id) ? <IcuRun key={id} id={id} /> : <IcuList />;
    }
    case 'debrief':
      return <Debrief />;
    case 'review':
      return <Review param={route.params[0]} />;
    case 'register':
      return <Register />;
    case 'mdo':
      return <Mdo param={route.params[0]} />;
    case 'ok':
      return <OkSim />;
    case 'dienst':
      return <DienstScherm param={route.params[0]} />;
    default:
      return <Home onStartDemo={startDemo} />;
  }
}

export function App() {
  return (
    <AppProvider>
      <TrainingBanner />
      <RotateHint />
      <Router />
    </AppProvider>
  );
}
