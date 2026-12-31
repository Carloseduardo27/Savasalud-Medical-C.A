/**
 * @file /public/js/controllers/dashboard.controller.js
 * @description Controlador del dashboard ejecutivo. Orquesta data + view
 * + callbacks de navegación y refresh.
 */

import dashboardModel from '../models/dashboard.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

const dashboardPage = async ({ view, mount, query }) => {
  setupChrome('Dashboard');
  const currentRange = query?.range || '30d';

  const navigate = (range) => router.navigate('/dashboard', { range });

  const render = (state) => {
    view(mount, {
      ...state,
      range: currentRange,
      onChangeRange: (newRange) => navigate(newRange),
      onBarClick: (item) => router.navigate(`/stock/${item.product_id}/kardex`),
      onRefresh: () => refresh(),
    });
  };

  const refresh = async () => {
    render({ data: null, loading: true, error: null });
    await load();
  };

  const load = async () => {
    try {
      const data = await dashboardModel.getDashboard(currentRange);
      render({ data, loading: false, error: null });
    } catch (err) {
      if (err.code === 'UNAUTHENTICATED') {
        router.navigate('/login');
        return;
      }
      toast.error(humanizeError(err.code, 'No se pudo cargar el dashboard.'));
      render({ data: null, loading: false, error: err });
    }
  };

  render({ data: null, loading: true, error: null });
  await load();
};

export const dashboardController = { dashboardPage };

export default dashboardController;
