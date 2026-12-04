*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử tìm kiếm đơn hàng, chi tiết đơn hàng và lịch sử đơn của khách (TC_ADMIN_ORDER_SEARCH_001->003, TC_ADMIN_ORDER_DETAIL_001, TC_ADMIN_USER_ORDERS_001->002).
Force Tags        quan_tri    don_hang_nang_cao

*** Test Cases ***
[TC_ADMIN_ORDER_SEARCH_001] Tìm đơn theo mã đơn
    [Tags]    medium    smoke    tim_kiem_don
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    id:orderSearch
    Input Text    id:orderSearch    ${maDon}
    Wait Until Element Contains    id:adminOrderList    ${maDon}
    Clear Element Text    id:orderSearch
    Wait Until Element Contains    id:adminOrderList    ${maDon}

[TC_ADMIN_ORDER_SEARCH_002] Tìm đơn theo tên hoặc email khách hàng
    [Tags]    medium    tim_kiem_don
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    id:orderSearch
    Input Text    id:orderSearch    khach@petcare.vn
    Wait Until Element Contains    id:adminOrderList    ${maDon}

[TC_ADMIN_ORDER_SEARCH_003] Kết hợp tìm kiếm đơn với bộ lọc trạng thái
    [Tags]    medium    tim_kiem_don
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    id:orderStatusFilter
    Select From List By Value    id:orderStatusFilter    pending
    Input Text    id:orderSearch    ${maDon}
    Wait Until Element Contains    id:adminOrderList    ${maDon}
    Select From List By Value    id:orderStatusFilter    cancelled
    Wait Until Element Is Visible    id:adminOrderEmpty

[TC_ADMIN_ORDER_DETAIL_001] Xem đầy đủ chi tiết đơn hàng
    [Tags]    high    smoke    chi_tiet_don
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabOrders
    Wait Until Element Is Visible    id:adminOrderList
    Click Element    xpath://*[@id="adminOrderList"]//tr[contains(.,'${maDon}')]//button[contains(.,'Chi tiết')]
    Wait Until Element Is Visible    id:adminOrderDetail
    Element Should Contain    id:adminOrderDetail    ${maDon}
    Click Button    id:closeOrderDetail
    Element Should Not Be Visible    id:adminOrderDetail

[TC_ADMIN_USER_ORDERS_001] Xem lịch sử đơn hàng của khách
    [Tags]    medium    lich_su_don
    ${maDon}=    Tạo Đơn Mẫu
    Xác Nhận Đăng Xuất
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabUsers
    Wait Until Element Is Visible    id:userList
    Click Element    xpath://*[@id="userList"]//tr[contains(.,'khach@petcare.vn')]//button[contains(.,'Lịch sử đơn')]
    Wait Until Element Is Visible    id:userOrdersBox
    Element Should Contain    id:userOrdersBox    ${maDon}

[TC_ADMIN_USER_ORDERS_002] Hiển thị thông báo khi khách chưa có đơn
    [Tags]    low    lich_su_don
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabUsers
    Wait Until Element Is Visible    id:userList
    Click Element    xpath://*[@id="userList"]//tr[contains(.,'khach@petcare.vn')]//button[contains(.,'Lịch sử đơn')]
    Wait Until Element Is Visible    id:userOrdersBox
    Element Should Contain    id:userOrdersBox    chưa có đơn
