import { renderToString } from 'react-dom/server'
import DashboardOverview from '../../src/components/DashboardOverview.jsx'

globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
globalThis.matchMedia = globalThis.window.matchMedia

const data = {
  totalRisks: 76, withinRiskAppetite: 17, riskToleranceBreached: 2,
  overdueEvaluations: null, upcomingReview: null, totalKris: null, highRiskKris: null,
  riskLevelSummary: [{ key: 'CRITICAL', count: 2, displayLabel: 'Critical' }, { key: 'UNKNOWN', count: 38, displayLabel: 'Unknown' }],
  riskSummaryPriorityBased: [{ key: 'HIGH', count: 26, displayLabel: 'High' }, { key: 'UNKNOWN', count: 24, displayLabel: 'Unknown' }],
  riskByCategory: [{ key: 'OPERATIONAL', count: 22, displayLabel: 'Operational' }, { key: 'STRATEGIC', count: 22, displayLabel: 'Strategic' }],
  riskBySource: [{ key: 'EXTERNAL', count: 35, displayLabel: 'External' }],
  riskByImpact: [{ key: 'CATASTROPHIC', count: 21, displayLabel: 'Catastrophic' }],
  treatmentStrategy: [{ key: 'MITIGATE', count: 26, displayLabel: 'Mitigate' }],
  assessmentType: [{ key: 'QUALITATIVE', count: 57, displayLabel: 'Qualitative' }],
  riskAppetiteStatus: [{ key: 'WITHIN', count: 17, displayLabel: 'Within Risk Appetite' }],
  ratingWiseStatus: [{ label: 'Critical', Open: 0, 'In Progress': 0, Closed: 0, Unknown: 2 }],
  riskHeatmap: { cells: Array.from({ length: 25 }, (_, i) => ({ likelihoodPosition: (i % 5) + 1, impactPosition: Math.floor(i / 5) + 1, cellScore: i, cellLevelKey: 'LOW', dominantRiskLevelKey: i < 10 ? 'CRITICAL' : null, count: i < 10 ? 3 : 0, riskIds: [] })), totalRisks: 76, plottedRisks: 41 },
  riskRatingByLocation: [{ key: '14315', displayLabel: 'Gurugram', total: 26, breakdown: [{ key: 'CRITICAL', count: 2, displayLabel: 'Critical' }] }],
  riskRatingByCategory: [{ key: 'FINANCIAL', displayLabel: 'Financial', total: 16, breakdown: [{ key: 'MEDIUM', count: 4, displayLabel: 'Medium' }] }],
  functionWiseRiskRating: [{ key: '14318', displayLabel: 'ERM', total: 29, breakdown: [{ key: 'LOW', count: 7, displayLabel: 'Low' }] }],
  riskRatingByOwner: [{ key: '14336', displayLabel: 'Indira Gupta', total: 28, breakdown: [{ key: 'MEDIUM', count: 8, displayLabel: 'Medium' }] }],
  financialExposureByRisk: [{ riskId: 96576, riskTitle: 'Ransomware', annualLossExpectancy: 120, currency: 'INR', valueUnit: 'BILLION', basis: 'RESIDUAL' }],
  ermMaturityFunctionWise: [{ ermMaturityId: '1', totalWeightageScore: 76, overallMaturityLevel: 'Integrated', displayLabel: 'HR' }],
  ermMaturityCompanyWise: [{ ermMaturityId: '2', totalWeightageScore: 26, overallMaturityLevel: 'Emerging', displayLabel: 'Airtel' }],
  riskRegister: [{ riskId: 100039, riskTitle: 'Incident Management', category: 'OPERATIONAL', owner: 'Monu Verma', likelihood: null, impact: 19, inherentScore: 95, residualScore: null, rating: 'UNKNOWN', status: null }],
  riskRegisterPage: { page: 0, size: 20, totalElements: 76, hasNext: true },
  performance: [],
  performanceSeries: [{ recordId: 96581, indicator: 'Customer Complaints', currency: 'GBP', valueUnit: 'BILLION', measurementUnit: 'Count', points: Array(12).fill({ period: 'Jan', actual: 3, target: null }) }],
  performancePage: { page: 0, size: 20, hasNext: false },
  unavailableMetrics: {},
  notes: ['note one', 'note two'],
}

const html = renderToString(<DashboardOverview data={data} loading={false} error={null} showCoverage={true} />)
// Count each panel header title present
const titles = ['Risk by priority','Rating-wise status overview','Risk by category','Risk by source','Risk by impact','Treatment strategy','Assessment type','Risk appetite status','Risk heat map','Risk rating by location','Risk rating by category','Function-wise risk rating','Risk rating by owner','Financial exposure by risk','ERM maturity','KRI / KPI performance','Risk register','Live data coverage','Notes']
console.log('total html chars:', html.length)
for (const t of titles) console.log((html.includes(t) ? 'YES ' : 'NO  ') + t)
console.log('ChartBox minHeight divs:', (html.match(/min-height:240px|min-height:260px|min-height:200px/g) || []).length)
