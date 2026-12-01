import mongoose from "mongoose";
import { normalizeRole, tenantScopeStorage } from "../utils/tenantScope.js";

function scopedFilter(filter = {}) {
  const scope = tenantScopeStorage.getStore();

  if (!scope) {
    throw new Error("Tenant isolation context is required");
  }
  if (scope.role === "SYSTEM" || scope.role === "SUPER_ADMIN") {
    return filter;
  }
  if (!scope.organizationId) {
    throw new Error("Authenticated user has no organization");
  }

  return {
    ...filter,
    organizationId: new mongoose.Types.ObjectId(scope.organizationId)
  };
}

export function tenantIsolationPlugin(schema) {
  schema.add({
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: function () {
        return normalizeRole(this.role) !== "SUPER_ADMIN";
      }
    }
  });

  schema.index({ organizationId: 1 });

  schema.pre("validate", function () {
    if (this.organizationId) return;
    const scope = tenantScopeStorage.getStore();
    if (scope?.organizationId) this.organizationId = scope.organizationId;
  });

  schema.pre(["find", "findOne", "findOneAndUpdate", "findOneAndDelete",
    "countDocuments", "estimatedDocumentCount", "updateOne", "updateMany",
    "replaceOne", "deleteOne", "deleteMany"], function () {
    this.setQuery(scopedFilter(this.getQuery()));
  });

  schema.pre("aggregate", function () {
    const pipeline = this.pipeline();
    const scope = tenantScopeStorage.getStore();
    if (!scope) throw new Error("Tenant isolation context is required");
    if (scope.role === "SYSTEM" || scope.role === "SUPER_ADMIN") return;
    if (!scope.organizationId) throw new Error("Authenticated user has no organization");

    const organizationId = new mongoose.Types.ObjectId(scope.organizationId);
    if (pipeline[0]?.$match) {
      pipeline[0] = { $match: { ...pipeline[0].$match, organizationId } };
    } else {
      pipeline.unshift({ $match: { organizationId } });
    }
  });
}
