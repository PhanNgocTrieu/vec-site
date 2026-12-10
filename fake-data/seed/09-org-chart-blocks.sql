-- Fake job descriptions of the org chart blocks for local development and tests (004 T032).
-- The six blocks come from the migration; only these texts are fake. Never load into
-- production.
update public.org_chart_blocks b
set description_en = v.en, description_vi = v.vi
from (values
    ('head_unit', 'Fake: leads the church and sets its direction.',
        'Giả: dẫn dắt Hội Thánh và định hướng chung.'),
    ('core_team', 'Fake: supports the Head Unit and looks after the ministries and small groups reporting to them.',
        'Giả: hỗ trợ Head Unit và chăm sóc các ban ngành, nhóm nhỏ báo cáo cho mình.'),
    ('departments', 'Fake: serve in worship, welcome, media, translation and the treasury.',
        'Giả: phục vụ thờ phượng, chào mừng, truyền thông, thông dịch và thủ quỹ.'),
    ('cell_groups', 'Fake: meet during the week to care for one another.',
        'Giả: sinh hoạt trong tuần, chăm sóc lẫn nhau.'),
    ('assembly', 'Fake: everyone who worships with the church.',
        'Giả: mọi người sinh hoạt cùng Hội Thánh.'),
    ('system_admin', 'Fake: manages sign-in accounts and the system settings.',
        'Giả: quản lý tài khoản đăng nhập và thiết lập hệ thống.')
) as v (code, en, vi)
where b.code = v.code;
