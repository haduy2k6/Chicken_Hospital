/**
 * Enum dùng chung giữa các entity. Tách riêng để tránh vòng import
 * (specialty.entity -> patient.entity -> medical-case.entity -> specialty.entity)
 * khiến `Object.values(Gender)` chạy trước khi enum được khởi tạo.
 */
export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female',
  OTHER = 'Other',
}
