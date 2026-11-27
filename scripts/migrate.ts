import { getSql, closeSql } from "../src/core/db";
import { migrate } from "../src/core/migrate";
(async () => {
  await migrate(getSql());
  console.log("migrations applied");
  await closeSql();
})();
