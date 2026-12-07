export type SeverityLevel = 'Nghiêm trọng' | 'Trung bình' | 'Nhẹ';

export type MechanismCategory = 'Dược động học' | 'Dược lực học' | 'Hỗn hợp';

export interface RecognizedMedication {
  inputName: string;
  activeIngredient: string;
  drugClass: string;
}

export interface DrugInteraction {
  id: string;
  drugA: string;
  drugB: string;
  severity: SeverityLevel;
  mechanismCategory: MechanismCategory;
  mechanismShort: string;
  clinicalConsequence: string;
  pharmacistRecommendation: string;
  evidenceLevel: string;
}

export interface InteractionAnalysisResponse {
  recognizedMedications: RecognizedMedication[];
  overallSummary: string;
  interactions: DrugInteraction[];
  bulletSummary?: string[];
  safeNotes: string[];
  unrecognizedEntries: string[];
  medicalDisclaimer: string;
}

export interface ClinicalCasePreset {
  id: string;
  title: string;
  specialty: string;
  patientContext: string;
  medicationsText: string;
  learningObjective: string;
}
