import { getPortalPath } from "./portal";

describe("portal routing", () => {
  it.each([
    ["SUPER_ADMIN", "/portal/admin"],
    ["super_admin", "/portal/admin"],
    ["LANDLORD", "/portal/landlord"],
    ["landlord", "/portal/landlord"],
    ["CARETAKER", "/portal/caretaker"],
    ["caretaker", "/portal/caretaker"],
    ["TENANT", "/portal/tenant"],
    ["tenant", "/portal/tenant"]
  ])("maps %s to %s", (role, expectedPath) => {
    expect(getPortalPath(role)).toBe(expectedPath);
  });
});
