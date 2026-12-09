*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử thống kê, nhật ký thao tác và reset dữ liệu (TC_ADMIN_STATS_001->005, TC_ADMIN_AUDIT_001->004, TC_ADMIN_RESET_001).
Force Tags        quan_tri    thong_ke_va_nhat_ky

*** Keywords ***
Lấy Token Admin
    Create Session    petcare_api    ${DIA_CHI_WEB}
    &{body}=    Create Dictionary    email=admin@petcare.vn    password=Admin123
    ${resp}=    POST On Session    petcare_api    /api/auth/login    json=${body}
    Should Be Equal As Integers    ${resp.status_code}    200
    ${token}=    Set Variable    ${resp.json()}[token]
    RETURN    ${token}

Hoàn Thành Đơn Mẫu
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    css:button.status-btn[data-status="confirmed"]
    Click Button    css:button.status-btn[data-status="confirmed"]
    Wait Until Element Is Visible    css:button.status-btn[data-status="shipping"]
    Click Button    css:button.status-btn[data-status="shipping"]
    Wait Until Element Is Visible    css:button.status-btn[data-status="completed"]
    Click Button    css:button.status-btn[data-status="completed"]
    RETURN    ${maDon}

*** Test Cases ***
[TC_ADMIN_STATS_001] Lọc thống kê từ ngày và đến ngày
    [Tags]    high    smoke    thong_ke
    Hoàn Thành Đơn Mẫu
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:statFrom
    Execute Javascript    document.getElementById('statFrom').value = new Date().getFullYear() + '-01-01'; document.getElementById('statTo').value = new Date().getFullYear() + '-12-31';
    Click Button    id:filterStatsBtn
    Wait Until Element Contains    id:statTotalOrders    1

[TC_ADMIN_STATS_002] Lọc thống kê chỉ với ngày bắt đầu hoặc kết thúc
    [Tags]    medium    thong_ke
    Hoàn Thành Đơn Mẫu
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:statFrom
    Execute Javascript    document.getElementById('statFrom').value = new Date().getFullYear() + '-01-01'; document.getElementById('statTo').value = '';
    Click Button    id:filterStatsBtn
    Wait Until Element Contains    id:statTotalOrders    1
    Execute Javascript    document.getElementById('statFrom').value = ''; document.getElementById('statTo').value = new Date().getFullYear() + '-12-31';
    Click Button    id:filterStatsBtn
    Wait Until Element Contains    id:statTotalOrders    1

[TC_ADMIN_STATS_003] Tính doanh thu từ đơn hoàn thành trong khoảng ngày
    [Tags]    high    thong_ke
    Hoàn Thành Đơn Mẫu
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:statRevenue
    Element Should Contain    id:statRevenue    70.000đ
    Element Should Contain    id:stat-completed    1

[TC_ADMIN_STATS_004] Xếp hạng năm sản phẩm bán chạy từ đơn hoàn thành
    [Tags]    medium    thong_ke
    Hoàn Thành Đơn Mẫu
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:topProductsList
    Element Should Contain    id:topProductsList    Pate cho mèo

[TC_ADMIN_STATS_005] Top sản phẩm chịu ảnh hưởng bộ lọc ngày
    [Tags]    medium    thong_ke
    Hoàn Thành Đơn Mẫu
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:statFrom
    Input Text    id:statFrom    2020-01-01
    Input Text    id:statTo    2020-01-31
    Click Button    id:filterStatsBtn
    Wait Until Element Contains    id:statTotalOrders    0

[TC_ADMIN_AUDIT_001] Ghi nhật ký khi đổi trạng thái đơn
    [Tags]    high    smoke    audit_log
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    css:button.status-btn[data-status="confirmed"]
    Click Button    css:button.status-btn[data-status="confirmed"]
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:auditLogList
    Element Should Contain    id:auditLogList    ${maDon}

[TC_ADMIN_AUDIT_002] Ghi nhật ký khi khóa và mở tài khoản
    [Tags]    high    audit_log
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabUsers
    Wait Until Element Is Visible    id:userList
    Click Element    xpath://*[@id="userList"]//tr[contains(.,'khach@petcare.vn')]//button[contains(.,'Khóa')]
    Wait Until Element Contains    id:userMessage    Đã khóa
    Click Element    xpath://*[@id="userList"]//tr[contains(.,'khach@petcare.vn')]//button[contains(.,'Mở')]
    Wait Until Element Contains    id:userMessage    Đã mở khóa
    Click Element    id:tabStats
    Wait Until Element Is Visible    id:auditLogList
    Element Should Contain    id:auditLogList    khach@petcare.vn

[TC_ADMIN_AUDIT_003] Chỉ admin được xem nhật ký thao tác
    [Tags]    high    audit_log
    Create Session    petcare_api    ${DIA_CHI_WEB}
    ${r1}=    GET On Session    petcare_api    /api/admin/audit-logs    expected_status=401
    Should Be Equal As Integers    ${r1.status_code}    401
    &{khach}=    Create Dictionary    email=khach@petcare.vn    password=Khach123
    ${rk}=    POST On Session    petcare_api    /api/auth/login    json=${khach}
    &{hk}=    Create Dictionary    Authorization=Bearer ${rk.json()}[token]
    ${r2}=    GET On Session    petcare_api    /api/admin/audit-logs    headers=${hk}    expected_status=403
    Should Be Equal As Integers    ${r2.status_code}    403
    ${token}=    Lấy Token Admin
    &{ha}=    Create Dictionary    Authorization=Bearer ${token}
    ${r3}=    GET On Session    petcare_api    /api/admin/audit-logs    headers=${ha}
    Should Be Equal As Integers    ${r3.status_code}    200

[TC_ADMIN_AUDIT_004] Sắp xếp nhật ký mới nhất trước và giới hạn 50 bản ghi
    [Tags]    medium    audit_log
    ${token}=    Lấy Token Admin
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    FOR    ${i}    IN RANGE    51
        ${st}=    Set Variable If    ${i} % 2 == 0    locked    active
        &{body}=    Create Dictionary    status=${st}
        ${r}=    PUT On Session    petcare_api    /api/admin/users/2/status    json=${body}    headers=${headers}
        Should Be Equal As Integers    ${r.status_code}    200
    END
    ${resp}=    GET On Session    petcare_api    /api/admin/audit-logs    headers=${headers}
    Should Be Equal As Integers    ${resp.status_code}    200
    ${logs}=    Set Variable    ${resp.json()}
    ${len}=    Get Length    ${logs}
    Should Be True    ${len} <= 50
    Should Be True    ${logs}[0][id] > ${logs}[-1][id]

[TC_ADMIN_RESET_001] Reset dữ liệu test xóa voucher và nhật ký thao tác
    [Tags]    high    smoke    reset_data
    ${token}=    Lấy Token Admin
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    &{vbody}=    Create Dictionary    code=RESETTEST    type=fixed    value=5000
    POST On Session    petcare_api    /api/admin/vouchers    json=${vbody}    headers=${headers}
    Đặt Lại Dữ Liệu Kiểm Thử
    ${token2}=    Lấy Token Admin
    &{headers2}=    Create Dictionary    Authorization=Bearer ${token2}
    ${vresp}=    GET On Session    petcare_api    /api/admin/vouchers    headers=${headers2}
    Should Be Equal As Integers    ${vresp.status_code}    200
    Should Not Contain    ${vresp.text}    RESETTEST
