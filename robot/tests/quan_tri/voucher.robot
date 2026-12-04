*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử quản trị voucher (TC_VOUCHER_ADMIN_001 -> 008).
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
    Input Text    id:vExpiresAt    2099-12-31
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
    Wait Until Element Contains    id:voucherError    tồn tại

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
    Wait Until Element Contains    id:voucherMessage    Đã
    Click Element    xpath://*[@id="adminVoucherList"]//tr[contains(.,'PETFIX10')]//button[contains(.,'Bật')]
    Wait Until Element Contains    id:voucherMessage    Đã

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
    Wait Until Element Contains    id:voucherMessage    Đã xóa voucher
    Element Should Not Contain    id:adminVoucherList    PETFIX10
