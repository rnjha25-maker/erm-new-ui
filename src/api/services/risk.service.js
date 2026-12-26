/**
 * Risk lifecycle — the core ERM modules.
 *
 * Covers Identification, Assessment, Treatment (+ evidence), Control, Review,
 * Maturity, Escalation and KRI/KPI evaluation. Paged reads take `{ page, size }`;
 * the dropdown and status calls are the small exceptions noted inline.
 */

import { get, post, put, del, query } from "../client";

/* ============================================= Risk Identification & Assessment */

/** Full risk register. `params` is a filter object serialized to the query. */
export const getAllRisks = (params = {}) =>
  get(`/erm/risk/all-risks${query(params)}`);
export const getRiskById = (riskId) => get(`/erm/risk/get-risk/${riskId}`);
export const deleteRisk = (riskId) => del(`/erm/risk/delete-risk/${riskId}`);
/** Create/update a risk identification record. */
export const saveRisk = (payload) => post("/erm/risk/save", payload);
/** Lightweight risk list for dropdowns (title + id). */
export const getAllRiskDropdown = () =>
  get("/erm/risk/all-risk-dropdown?page=0&size=10");
/** Lifecycle status transition for a risk. */
export const updateRiskStatus = (payload) =>
  put("/erm/risk/update-status", payload);

export const getAllRiskAssessments = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/risk/all-assessments${query({ page, size })}`);
export const getRiskAssessmentById = (assessmentId) =>
  get(`/erm/risk/get-assessment/${assessmentId}`);
export const saveRiskAssessment = (payload) =>
  post("/erm/risk/save-assessment", payload);

/* ========================================================== Risk Treatment */

export const getAllRiskTreatments = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/risk-treatment/all${query({ page, size })}`);
export const saveRiskTreatment = (payload) =>
  post("/erm/risk-treatment/save", payload);

/** Evidence metadata for a treatment (data.documentId null when none). */
export const getRiskTreatmentEvidence = (treatmentId) =>
  get(`/erm/risk-treatment/${treatmentId}/evidence`);
/** Evidence document content + metadata (Base64 fileContent). */
export const getRiskTreatmentEvidenceDocument = (documentId) =>
  get(`/erm/risk-treatment/evidence/${documentId}`);
/** Upload/replace evidence (multipart). `formData` is a FormData instance. */
export const uploadRiskTreatmentEvidence = (treatmentId, formData) =>
  post(`/erm/risk-treatment/${treatmentId}/evidence`, formData, { form: true });
export const deleteRiskTreatmentEvidence = (treatmentId, documentId) =>
  del(`/erm/risk-treatment/${treatmentId}/evidence/${documentId}`);

/* ============================================================ Risk Control */

export const getAllRiskControls = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/riskcontrol/all${query({ page, size })}`);
export const getRiskControlById = (controlId) =>
  get(`/erm/riskcontrol/get/${controlId}`);
export const saveRiskControl = (payload) =>
  post("/erm/riskcontrol/save", payload);
export const deleteRiskControl = (controlId) =>
  del(`/erm/riskcontrol/delete-risk/${controlId}`);

/* ============================================================= Risk Review */

export const getAllRiskReviews = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/riskReview/all${query({ page, size })}`);
export const saveRiskReview = (payload) =>
  post("/erm/riskReview/save", payload);
export const deleteRiskReview = (reviewId) =>
  del(`/erm/riskReview/delete/${reviewId}`);

/* =========================================================== Risk Maturity */

export const getAllMaturity = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/maturity/all${query({ page, size })}`);
export const saveMaturity = (payload) => post("/erm/maturity/save", payload);
export const deleteMaturity = (maturityId) =>
  del(`/erm/maturity/delete/${maturityId}`);

/* ============================================================= Escalation */

export const getAllEscalations = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/escalations/get-all${query({ page, size })}`);
export const getEscalationById = (escalationId) =>
  get(`/erm/escalations/${escalationId}`);
export const getEscalationView = (escalationId) =>
  get(`/erm/escalations/get-view/${escalationId}`);
export const saveEscalation = (payload) =>
  post("/erm/escalations/save", payload);
export const deleteEscalation = (escalationId) =>
  del(`/erm/escalations/delete/${escalationId}`);

/* ====================================================== KRI / KPI Evaluation */

/* KRI-KPI review (the KRI side, note the backend's 'riview' spelling). */
export const getAllKri = ({ page = 0, size = 10 } = {}) =>
  get(`/erm/kri-kpi-riview/all${query({ page, size })}`);
export const getKriById = (kriId) => get(`/erm/kri-kpi-riview/get/${kriId}`);
export const saveKriKpi = (payload) =>
  post("/erm/kri-kpi-riview/save", payload);
export const deleteKri = (kriId) => del(`/erm/kri-kpi-riview/delete/${kriId}`);

/* KPA-KPI review (the KRA/KPI side). saveKpaKpiReview: id=0 to create. */
export const getAllKpaKpiReviews = () => get("/erm/kpa-kpi-review/all");
export const getKpaKpiReviewById = (id) => get(`/erm/kpa-kpi-review/${id}`);
export const saveKpaKpiReview = (payload) =>
  post("/erm/kpa-kpi-review", payload);
export const saveRiskKri = (payload) =>
  post("/erm/kpa-kpi-review/save", payload);
export const deleteKpaKpiReview = (id) => del(`/erm/kpa-kpi-review/${id}`);
