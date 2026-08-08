// Ponto de entrada do app. A partir da Fase 2, apenas monta as rotas
// (app/routes.tsx) — o placeholder da Fase 1 foi substituído pelo RoleGate.
//
// Fase 11: ToastContainer montado aqui (nível raiz), pra estar disponível em
// qualquer rota — é onde as notificações do passageiro aparecem
// (HomeScreen.tsx chama `toast(...)`, mas o container que efetivamente
// desenha os toasts na tela precisa existir uma vez só, fora das rotas que
// trocam).

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import AppRoutes from './routes';

function App() {
  return (
    <>
      <AppRoutes />
      <ToastContainer position="top-center" autoClose={5000} newestOnTop />
    </>
  );
}

export default App;
