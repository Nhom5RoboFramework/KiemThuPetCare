*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử quản trị voucher (TC_VOUCHER_ADMIN_001 -> 012).
Force Tags        quan_tri    voucher_admin

*** Test Cases ***
[TC_VOUCHER_ADMIN_001] Tạo voucher giảm số tiền cố định
    [Tags]    high    smoke
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Element Should Contain    id:adminVoucherList    PETFIX10

[TC_VOUCHER_ADMIN_002] Tạo voucher giảm theo phần trăm
    [Tags]    high
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETPCT20
    Select From List By Value    id:vType    percent
    Input Text    id:vValue    20
    Input Text    id:vMinOrder    50000
    Input Text    id:vMaxUses    5
    Execute Javascript    document.getElementById('vExpiresAt').value = '2099-12-31';
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Element Should Contain    id:adminVoucherList    PETPCT20

[TC_VOUCHER_ADMIN_003] Từ chối mã voucher trùng không phân biệt hoa thường
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Input Text    id:vCode    petfix10
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:vCodeError    tồn tại

[TC_VOUCHER_ADMIN_004] Từ chối mã voucher ngắn hơn 3 hoặc dài hơn 30 ký tự
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    AB
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:vCodeError    3 đến 30 ký tự
    ${ma31}=    Evaluate    'A' * 31
    Input Text    id:vCode    ${ma31}
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:vCodeError    3 đến 30 ký tự

[TC_VOUCHER_ADMIN_005] Kiểm tra biên giá trị voucher phần trăm
    [Tags]    high
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Select From List By Value    id:vType    percent
    Input Text    id:vCode    PCT001
    Input Text    id:vValue    1
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Input Text    id:vCode    PCT100
    Input Text    id:vValue    100
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Input Text    id:vCode    PCT000
    Input Text    id:vValue    0
    Click Button    id:saveVoucherButton
    Wait Until Element Is Visible    id:vValueError
    Input Text    id:vCode    PCT101
    Input Text    id:vValue    101
    Click Button    id:saveVoucherButton
    Wait Until Element Is Visible    id:vValueError

[TC_VOUCHER_ADMIN_006] Từ chối giá trị giảm không phải số nguyên dương
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Select From List By Value    id:vType    fixed
    FOR    ${val}    IN    0    -1    10.5    abc
        Input Text    id:vCode    BADVAL
        Input Text    id:vValue    ${val}
        Click Button    id:saveVoucherButton
        Wait Until Element Is Visible    id:vValueError
    END

[TC_VOUCHER_ADMIN_007] Bật tắt voucher trong danh sách
    [Tags]    high
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Tắt')]
    Wait Until Element Is Visible    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Bật')]
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Bật')]
    Wait Until Element Is Visible    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Tắt')]

[TC_VOUCHER_ADMIN_008] Xóa voucher sau thao tác xác nhận lần hai
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Xóa')]
    Wait Until Element Contains    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]    Bấm lại để xóa
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Bấm lại để xóa')]
    Wait Until Page Does Not Contain Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]
    Element Should Not Contain    id:adminVoucherList    PETFIX10

[TC_VOUCHER_ADMIN_009] Chỉnh sửa thông tin voucher hợp lệ
    [Tags]    high    smoke
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Sửa')]
    Wait Until Element Is Visible    id:cancelVoucherEditButton
    Element Should Contain    id:voucherFormTitle    Sửa mã giảm giá
    Input Text    id:vCode    PETEDIT20
    Select From List By Value    id:vType    percent
    Input Text    id:vValue    20
    Input Text    id:vMinOrder    50000
    Input Text    id:vMaxUses    10
    Execute Javascript    document.getElementById('vExpiresAt').value = '2099-12-31';
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã cập nhật voucher PETEDIT20
    Element Should Contain    id:adminVoucherList    PETEDIT20
    Element Should Contain    id:adminVoucherList    20%
    Element Should Contain    id:adminVoucherList    50.000đ
    Element Should Not Contain    id:adminVoucherList    PETFIX10
    Element Should Not Be Visible    id:cancelVoucherEditButton

[TC_VOUCHER_ADMIN_010] Từ chối sửa mã voucher trùng với mã đã tồn tại
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher PETFIX10
    Input Text    id:vCode    PETFIX20
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    20000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher PETFIX20
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX20')]//button[contains(.,'Sửa')]
    Wait Until Element Is Visible    id:cancelVoucherEditButton
    Input Text    id:vCode    petfix10
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:vCodeError    tồn tại
    Element Should Contain    id:adminVoucherList    PETFIX20

[TC_VOUCHER_ADMIN_011] Từ chối sửa voucher với giá trị giảm không hợp lệ
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Sửa')]
    Wait Until Element Is Visible    id:cancelVoucherEditButton
    Select From List By Value    id:vType    percent
    Input Text    id:vValue    101
    Click Button    id:saveVoucherButton
    Wait Until Element Is Visible    id:vValueError
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    0
    Click Button    id:saveVoucherButton
    Wait Until Element Is Visible    id:vValueError

[TC_VOUCHER_ADMIN_012] Hủy chỉnh sửa voucher khôi phục form tạo mới
    [Tags]    low
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabVouchers
    Wait Until Element Is Visible    id:vCode
    Input Text    id:vCode    PETFIX10
    Select From List By Value    id:vType    fixed
    Input Text    id:vValue    10000
    Click Button    id:saveVoucherButton
    Wait Until Element Contains    id:voucherMessage    Đã tạo voucher
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Sửa')]
    Wait Until Element Is Visible    id:cancelVoucherEditButton
    Input Text    id:vCode    TAMTHOI
    Click Button    id:cancelVoucherEditButton
    Wait Until Element Is Not Visible    id:cancelVoucherEditButton
    Textfield Value Should Be    id:vCode    ${EMPTY}
    Element Should Contain    id:voucherFormTitle    Tạo mã giảm giá
    Element Should Contain    id:adminVoucherList    PETFIX10
