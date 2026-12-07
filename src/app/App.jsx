import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppRoutes } from './router';

export function App() {
  return <BrowserRouter>
    <AppRoutes />
    <Toaster position="top-right" richColors />
  </BrowserRouter>;
}
