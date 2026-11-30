import type { ClinicalCasePreset } from '../types/interaction';

export const FALLBACK_MEDICAL_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích chỉ mang tính chất tham khảo, phục vụ mục đích học tập và tra cứu kiến thức dược lý cho sinh viên ngành Dược. Hệ thống không thay thế chẩn đoán y khoa, quyết định kê đơn hay tư vấn chuyên môn từ bác sĩ điều trị và dược sĩ lâm sàng. Luôn đối chiếu với Dược thư Quốc gia Việt Nam và tờ hướng dẫn sử dụng thuốc chính thức trước khi áp dụng trên lâm sàng.';

export const CLINICAL_CASE_PRESETS: ClinicalCasePreset[] = [
  {
    id: 'cardio-afib',
    title: 'Ca 1: Rung nhĩ & Bệnh mạch vành',
    specialty: 'Tim mạch',
    patientContext: 'Nam, 69 tuổi, rung nhĩ mạn tính kèm tiền sử đặt stent mạch vành và đau dạ dày.',
    medicationsText: 'Warfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg\nAtorvastatin 20mg',
    learningObjective:
      'Quan sát tương tác ức chế CYP2C9/CYP3A4 của Amiodarone lên Warfarin và cộng hợp xuất huyết với Aspirin.',
  },
  {
    id: 'endo-ckd',
    title: 'Ca 2: Tăng huyết áp & Đái tháo đường',
    specialty: 'Nội tiết – Thận',
    patientContext: 'Nữ, 64 tuổi, đái tháo đường type 2, suy tim nhẹ, eGFR 42 mL/phút/1.73m².',
    medicationsText: 'Enalapril 10mg\nSpironolactone 25mg\nMetformin 850mg\nIbuprofen 400mg',
    learningObjective:
      'Nhận diện nguy cơ tăng kali máu nặng (ACEi + lợi tiểu giữ kali) và tổn thương thận cấp (Triple Whammy).',
  },
  {
    id: 'id-resp',
    title: 'Ca 3: Nhiễm khuẩn hô hấp & Rối loạn lipid',
    specialty: 'Truyền nhiễm – Nội tổng quát',
    patientContext: 'Nam, 58 tuổi, viêm phổi cộng đồng đang điều trị ngoại trú, nền rối loạn lipid máu.',
    medicationsText: 'Clarithromycin 500mg\nSimvastatin 40mg\nCiprofloxacin 500mg\nCanxi carbonat 500mg',
    learningObjective:
      'Phân tích ức chế mạnh CYP3A4 (nguy cơ tiêu cơ vân) và tương tác chelat hóa giảm hấp thu Quinolon.',
  },
  {
    id: 'neuro-pain',
    title: 'Ca 4: Trầm cảm & Đau sau phẫu thuật',
    specialty: 'Tâm thần kinh',
    patientContext: 'Nữ, 45 tuổi, rối loạn trầm cảm đang dùng SSRI kèm đau cấp tính sau tiểu phẫu.',
    medicationsText: 'Fluoxetine 20mg\nTramadol 50mg\nDiazepam 5mg\nParacetamol 500mg',
    learningObjective:
      'Nhận biết nguy cơ hội chứng Serotonin, ức chế CYP2D6 làm giảm hoạt tính giảm đau và ức chế thần kinh trung ương.',
  },
];

export interface MechanismReferenceItem {
  code: string;
  title: string;
  group: 'Dược động học (ADME)' | 'Dược lực học (PD)';
  summary: string;
  examplePair: string;
}

export const MECHANISM_REFERENCES: MechanismReferenceItem[] = [
  {
    code: 'ADME-A',
    title: 'Thay đổi hấp thu qua đường tiêu hóa',
    group: 'Dược động học (ADME)',
    summary:
      'Tạo phức chelat không tan với ion kim loại đa hóa trị (Ca²⁺, Fe²⁺, Al³⁺, Mg²⁺) hoặc thay đổi pH dạ dày làm giảm độ tan của thuốc.',
    examplePair: 'Ciprofloxacin + Canxi / Sắt',
  },
  {
    code: 'ADME-M',
    title: 'Cảm ứng hoặc ức chế enzym CYP450',
    group: 'Dược động học (ADME)',
    summary:
      'Thuốc ức chế (Clarithromycin, Fluconazole, Amiodarone) làm tăng nồng độ thuốc nền gây độc tính; thuốc cảm ứng (Rifampicin, Carbamazepine) làm mất hiệu lực điều trị.',
    examplePair: 'Simvastatin + Clarithromycin (CYP3A4)',
  },
  {
    code: 'ADME-E',
    title: 'Cạnh tranh bài tiết tại ống thận',
    group: 'Dược động học (ADME)',
    summary:
      'Giảm tưới máu cầu thận (NSAID co tiểu động mạch đến) hoặc cạnh tranh chất vận chuyển ống thận (OAT/OCT) dẫn đến tích lũy thuốc và tăng độc tính.',
    examplePair: 'Methotrexate + Ibuprofen',
  },
  {
    code: 'PD-SYN',
    title: 'Hiệp đồng tăng tác dụng / độc tính',
    group: 'Dược lực học (PD)',
    summary:
      'Hai thuốc tác động cùng đích hoặc cùng con đường sinh lý làm khuếch đại đáp ứng dược lý quá mức (xuất huyết, tăng kali máu, kéo dài QT, hội chứng Serotonin).',
    examplePair: 'Warfarin + Aspirin / Enalapril + Spironolactone',
  },
];
