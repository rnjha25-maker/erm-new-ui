/**
 * Live category + field authoring (Super Admin) against the ERM backend.
 *
 * Contract (verified live on 13.205.110.140, Super Admin token):
 *
 *   POST /org/field/save
 *   {
 *     "categoryId": 103407,           // 0 = create a new category
 *     "moduleId":   1,
 *     "category":   "Risk Treatment", // the category NAME, a plain string
 *     "tableId":    3038,             // system table id
 *     "tableName":  "subRisk",        // REQUIRED as well: this is what sets
 *                                     // mappedWithTable. Leave it out and the
 *                                     // backend nulls the category's table,
 *                                     // which breaks data entry and makes
 *                                     // get-system-tables 500 for the module.
 *     "fields": [
 *       {
 *         "fieldId":            103418,      // sent, but ids are re-issued
 *         "fieldName":          "Sub Risk Name",
 *         "fieldType":          "Input Field",
 *         "mappedWithColumnId": 3040,        // system column id (unique)
 *         "fieldBehavior":      null,
 *         "required":           true,
 *         "showGridColumn":     true,
 *         "showInView":         true,
 *         "disabled":           false,
 *         "fieldOrder":         1
 *       }
 *     ]
 *   }
 *   DELETE /org/field/delete-field/{fieldId}
 *   DELETE /org/field/delete-category/{categoryId}
 *   GET    /org/field/get-all-category-fields/{moduleId}   (authoring read)
 *   GET    /org/field/get-system-tables/{moduleId}         (tables still free)
 *   GET    /org/field/get-system-table-by-name/{name}      ({ id, systemFields })
 *
 * Behaviour that drives the logic below:
 *   1. Save REPLACES the whole field list. A field left out is deleted, and
 *      every field that stays gets a NEW id — even with the same fieldId.
 *   2. A field's stable identity is its column (`mappedWithColumnId`, read
 *      back as `systemFieldId`), not its id.
 *   3. Organizations are mapped by field ID through
 *      POST /org/organization/update-module, which REPLACES an org's whole
 *      mapping. Neither save nor delete touches those mappings, so after any
 *      change we re-point (or prune) the ids in every affected org, and we
 *      always send an org's other modules/categories back unchanged.
 */
import { ermConfigApi, organizationApi } from "../api";

const list = (d, key) => (Array.isArray(d) ? d : (d?.[key] ?? []));
const same = (a, b) => String(a) === String(b);

/** The column id a field is mapped to, whichever key the response used. */
export const columnOf = (f) =>
  f?.mappedWithColumnId ?? f?.systemFieldId ?? null;

/** One field row → the save-body shape. Unknown flags keep their defaults. */
function toFieldBody(f) {
  return {
    fieldId: Number(f.id ?? f.fieldId ?? 0) || 0,
    fieldName: String(f.fieldName ?? "").trim(),
    fieldType: f.fieldType ?? "Input Field",
    mappedWithColumnId: Number(columnOf(f)),
    fieldBehavior: f.fieldBehavior ?? null,
    required: Boolean(f.required),
    showGridColumn: f.showGridColumn ?? true,
    showInView: f.showInView ?? true,
    disabled: Boolean(f.disabled),
    fieldOrder: Number(f.fieldOrder ?? 0),
  };
}

/**
 * Build the POST /org/field/save body.
 * @param category { categoryId, moduleId, categoryName, tableId, tableName }
 * @param fields   the COMPLETE list the category should have after the save
 */
export function buildSavePayload(category, fields) {
  const body = fields.map(toFieldBody);
  if (body.some((f) => !f.fieldName))
    throw new Error("Every field needs a name.");
  const cols = body.map((f) => f.mappedWithColumnId);
  if (cols.some((c) => !Number.isFinite(c) || c <= 0)) {
    throw new Error("Every field must be mapped to a system column.");
  }
  if (new Set(cols).size !== cols.length) {
    throw new Error(
      "Two fields are mapped to the same column. Each column can be used once.",
    );
  }
  const categoryName = String(category.categoryName ?? "").trim();
  if (!categoryName) throw new Error("Category name is required.");
  const tableName = String(category.tableName ?? "").trim();
  if (!tableName || !Number(category.tableId)) {
    throw new Error("The category must be mapped to a system table.");
  }
  return {
    categoryId: Number(category.categoryId) || 0,
    moduleId: Number(category.moduleId),
    category: categoryName,
    tableId: Number(category.tableId),
    tableName,
    fields: body,
  };
}

/* ------------------------------------------------------------- reads */

/** Modules, shaped for the screen: { id, moduleId, code, name }. */
export async function loadModules() {
  const mods = list(await ermConfigApi.getAllModulesFromApi(), "modules");
  return mods.map((m) => {
    const name = m.moduleName ?? m.name ?? `Module ${m.moduleId}`;
    const code = (name.match(/\(([^)]+)\)\s*$/) ?? [])[1] ?? name;
    return { id: m.moduleId, moduleId: m.moduleId, code, name };
  });
}

/** A module's categories, shaped for the screen (fields sorted by order). */
export async function loadCategories(moduleId) {
  const cats = list(
    await ermConfigApi.getCategoryFieldsForAuthoring(moduleId),
    "categories",
  );
  return cats.map((c) => {
    const fields = [...(c.fields ?? [])].sort(
      (a, b) => (a.fieldOrder ?? 0) - (b.fieldOrder ?? 0),
    );
    return {
      id: c.categoryId,
      categoryId: c.categoryId,
      moduleId,
      categoryName: c.categoryName,
      mappedWithTable: c.mappedWithTable ?? "",
      fields,
      fieldCount: fields.length,
      status: "Active",
    };
  });
}

/** { id, tableName, systemFields: [{ id, systemField }] } for a table name. */
export async function loadTable(tableName) {
  const t = await ermConfigApi.getSystemTableColumns(tableName);
  if (!t?.id) throw new Error(`System table "${tableName}" not found.`);
  return t;
}

/** Tables a NEW category in this module can still map to. */
export async function loadFreeTables(moduleId) {
  return list(await ermConfigApi.getSystemTables(moduleId), "tables");
}

/** Every organization's current module mapping: [{ orgId, orgModules }]. */
export async function loadOrgMappings() {
  const orgs = list(
    await organizationApi.getAllOrganizations(),
    "organizations",
  );
  return Promise.all(
    orgs.map(async (o) => {
      const orgId = o.organizationId ?? o.id;
      try {
        const m = await ermConfigApi.getOrgModules(orgId);
        return { orgId, orgModules: m?.orgModules ?? [] };
      } catch {
        return { orgId, orgModules: [] };
      }
    }),
  );
}

/** Org ids that currently have this category mapped. */
export function orgsWithCategory(mappings, categoryId) {
  return mappings
    .filter((m) =>
      m.orgModules.some((mod) =>
        (mod.categories ?? []).some((c) => same(c.categoryId, categoryId)),
      ),
    )
    .map((m) => m.orgId);
}

/* ------------------------------------------------------ org mappings */

/**
 * Rewrite this category inside every org mapping.
 *   edit(fieldIds, orgId) → new fieldIds, or null to drop the category
 *   addTo                 → { orgIds, moduleId, fieldIds } to ADD it where missing
 * Only orgs whose mapping actually changes are written, and each write sends
 * that org's other modules/categories back as they were.
 */
async function rewriteMappings(categoryId, { edit = null, addTo = null } = {}) {
  const mappings = await loadOrgMappings();
  const touched = [];
  for (const { orgId, orgModules } of mappings) {
    let changed = false;
    let found = false;
    let next = orgModules.map((mod) => ({
      ...mod,
      categories: (mod.categories ?? []).flatMap((c) => {
        if (!same(c.categoryId, categoryId)) return [c];
        found = true;
        const fieldIds = edit
          ? edit(c.fieldIds ?? [], orgId)
          : (c.fieldIds ?? []);
        if (fieldIds === null) {
          changed = true;
          return [];
        }
        if (JSON.stringify(fieldIds) !== JSON.stringify(c.fieldIds ?? []))
          changed = true;
        return [{ ...c, orgId, fieldIds }];
      }),
    }));
    if (!found && addTo && addTo.orgIds.some((id) => same(id, orgId))) {
      const cat = {
        categoryId: Number(categoryId),
        orgId,
        fieldIds: addTo.fieldIds,
      };
      const mod = next.find((m) => same(m.moduleId, addTo.moduleId));
      next = mod
        ? next.map((m) =>
            m === mod
              ? { ...m, categories: [...(m.categories ?? []), cat] }
              : m,
          )
        : [...next, { moduleId: Number(addTo.moduleId), categories: [cat] }];
      changed = true;
    }
    // A module left with no categories is dropped from the mapping.
    next = next.filter((m) => (m.categories ?? []).length > 0);
    if (!changed) continue;
    await ermConfigApi.updateOrgModules({ orgId, orgModules: next });
    touched.push(orgId);
  }
  return touched;
}

/**
 * Save a category's full field list, then re-point every mapped org from the
 * old field ids to the new ones (matched by column).
 *   tableName the category's table (required — see the contract above)
 *   previous  the category's fields BEFORE the change (with ids)
 *   moved     { [oldFieldId]: newColumnId } for a field whose column changed
 */
async function persist({
  moduleId,
  categoryId,
  categoryName,
  tableName,
  fields,
  previous = [],
  moved = {},
}) {
  if (!String(tableName ?? "").trim()) {
    throw new Error(
      "This category has no mapped table on the backend, so it cannot be saved safely. Set its table first.",
    );
  }
  const table = await loadTable(tableName);
  const saved = await ermConfigApi.saveCategoryFields(
    buildSavePayload(
      {
        categoryId,
        moduleId,
        categoryName,
        tableId: table.id,
        tableName: table.tableName ?? tableName,
      },
      fields,
    ),
  );
  const cats = list(saved, "categories");
  const after =
    cats.find((c) => same(c.categoryId, categoryId)) ??
    cats.find((c) => c.categoryName === String(categoryName).trim());

  if (categoryId && previous.length) {
    const colByOldId = new Map(
      previous.map((f) => [String(f.id), String(columnOf(f))]),
    );
    for (const [oldId, col] of Object.entries(moved))
      colByOldId.set(String(oldId), String(col));
    const newIdByCol = new Map(
      (after?.fields ?? []).map((f) => [String(columnOf(f)), f.id]),
    );
    await rewriteMappings(categoryId, {
      edit: (ids) =>
        ids
          .map((id) => newIdByCol.get(colByOldId.get(String(id))))
          .filter((id) => id != null),
    });
  }
  return after;
}

/* ---------------------------------------------------------- categories */

/** Create a category (no fields yet) mapped to a system table. */
export async function createCategoryLive({
  moduleId,
  categoryName,
  tableName,
}) {
  return persist({
    moduleId,
    categoryId: 0,
    categoryName,
    tableName,
    fields: [],
  });
}

/**
 * Rename a category, or set its table when the backend has lost it
 * (`tableName` overrides the stored one). The table is otherwise fixed once
 * a category has fields.
 */
export async function renameCategoryLive({
  category,
  categoryName,
  tableName,
}) {
  return persist({
    moduleId: category.moduleId,
    categoryId: category.categoryId,
    categoryName,
    tableName: tableName || category.mappedWithTable,
    fields: category.fields,
    previous: category.fields,
  });
}

/** Delete a category and remove it from every organization's mapping. */
export async function deleteCategoryLive(categoryId) {
  await ermConfigApi.deleteCategory(categoryId);
  return rewriteMappings(categoryId, { edit: () => null });
}

/**
 * Set exactly which organizations use this category (with all its fields).
 * Merges into each org's existing mapping instead of replacing it, and
 * removes the category from orgs that are no longer selected.
 */
export async function setCategoryOrgsLive({ category, orgIds }) {
  const fieldIds = (category.fields ?? []).map((f) => Number(f.id));
  return rewriteMappings(category.categoryId, {
    edit: (ids, orgId) =>
      orgIds.some((id) => same(id, orgId)) ? fieldIds : null,
    addTo: { orgIds, moduleId: category.moduleId, fieldIds },
  });
}

/* -------------------------------------------------------------- fields */

/** Add a field. `field` = { fieldName, fieldType, required, fieldOrder, columnId }. */
export async function addCategoryField({ category, field }) {
  const existing = category.fields ?? [];
  const order =
    field.fieldOrder === "" || field.fieldOrder == null
      ? existing.reduce((m, f) => Math.max(m, Number(f.fieldOrder ?? 0)), -1) +
        1
      : Number(field.fieldOrder);
  return persist({
    moduleId: category.moduleId,
    categoryId: category.categoryId,
    categoryName: category.categoryName,
    tableName: category.mappedWithTable,
    previous: existing,
    fields: [
      ...existing,
      {
        fieldId: 0,
        fieldName: field.fieldName,
        fieldType: field.fieldType,
        required: field.required,
        fieldOrder: order,
        mappedWithColumnId: Number(field.columnId),
      },
    ],
  });
}

/** Edit one field (name, type, required, order, column). */
export async function updateCategoryField({ category, fieldId, changes }) {
  const existing = category.fields ?? [];
  const target = existing.find((f) => same(f.id, fieldId));
  if (!target) throw new Error("Field not found in this category.");
  const patch = { ...changes };
  const moved = {};
  if (
    changes.columnId != null &&
    changes.columnId !== "" &&
    !same(changes.columnId, columnOf(target))
  ) {
    patch.mappedWithColumnId = Number(changes.columnId);
    delete patch.systemFieldId;
    moved[target.id] = Number(changes.columnId);
  }
  delete patch.columnId;
  return persist({
    moduleId: category.moduleId,
    categoryId: category.categoryId,
    categoryName: category.categoryName,
    tableName: category.mappedWithTable,
    previous: existing,
    moved,
    fields: existing.map((f) => (f === target ? { ...f, ...patch } : f)),
  });
}

/** Delete one field (other ids stay) and prune it from every org mapping. */
export async function deleteCategoryField({ categoryId, fieldId }) {
  await ermConfigApi.deleteCategoryField(fieldId);
  return rewriteMappings(categoryId, {
    edit: (ids) => ids.filter((id) => !same(id, fieldId)),
  });
}
