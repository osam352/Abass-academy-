-- ABASS ACADEMY — تقييد إدخال طلبات استعادة كلمة المرور
-- إزالة سياسة INSERT المفتوحة التي كانت تسمح بإدخال حالات وحقول مراجعة غير موثوقة.
-- تبقى سياسة "Public can submit password reset requests" للسماح بطلب جديد pending فقط،
-- مع user_id/reviewed_at/reviewed_by فارغة، كما هو مطلوب من نموذج الاستعادة.

drop policy if exists password_reset_insert on public.password_reset_requests;
