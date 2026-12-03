const router = require("express").Router();
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const ctrl = require("../controllers/adminUserController");

router.use(authMiddleware, roleMiddleware("Admin"));

router.get("/roles", ctrl.getRoles);
router.get("/users", ctrl.getUsers);
router.post("/users", ctrl.createUser);
router.put("/users/:id", ctrl.updateUser);
router.patch("/users/:id/status", ctrl.toggleStatus);
router.get("/roles/full", ctrl.getRolesFull);
router.post("/roles", ctrl.createRole);
router.delete("/roles/:id", ctrl.deleteRole);
router.get("/roles/:id/permissions", ctrl.getRolePermissions);
router.put("/roles/:id/permissions", ctrl.saveRolePermissions);

router.get("/module-settings", ctrl.getModuleSettings);
router.patch("/module-settings/:id", ctrl.toggleModuleSetting);

module.exports = router;
