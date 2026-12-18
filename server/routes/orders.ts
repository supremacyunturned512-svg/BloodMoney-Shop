import { Router } from 'express';
import type { Db } from '../db.js';
import type { UserRow } from '../db.js';
import { ApiError, asyncRoute } from '../http.js';
import { requireAuth } from '../security.js';
import { createOrder, getOrderWithBuyer } from '../services/orders.js';
import { STAFF_MIN_ROLE } from '../validation.js';

export function createOrderRoutes(db: Db): Router {
  const router = Router();
  router.use(requireAuth);

  router.post(
    '/',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const order = createOrder(db, user, req.body);
      res.status(201).json({ order });
    }),
  );

  router.get(
    '/:code',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const order = getOrderWithBuyer(db, String(req.params.code));
      if (!order) throw new ApiError(404, 'Order not found.');
      const isOwner = order.buyer?.id === user.id;
      const isStaff = user.role >= STAFF_MIN_ROLE;
      if (!isOwner && !isStaff) throw new ApiError(404, 'Order not found.');
      if (!isStaff) {
        delete order.buyer;
        order.admin_notes = '';
      }
      res.json({ order });
    }),
  );

  return router;
}
