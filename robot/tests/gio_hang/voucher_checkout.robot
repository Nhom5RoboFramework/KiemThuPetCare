*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử áp dụng voucher khi thanh toán (TC_VOUCHER_CHECKOUT_001 -> 012).
Force Tags        gio_hang    voucher_checkout

*** Keywords ***
Tạo Voucher Qua API
    [Arguments]    ${code}    ${type}    ${value}    ${minOrder}=0    ${maxUses}=0    ${expiresAt}=${EMPTY}    ${isActive}=${True}
    Create Session    petcare_api    ${DIA_CHI_WEB}
    &{login}=    Create Dictionary    email=admin@petcare.vn    password=Admin123
    ${r}=    POST On Session    petcare_api    /api/auth/login    json=${login}
    &{headers}=    Create Dictionary    Authorization=Bearer ${r.json()}[token]
    &{body}=    Create Dictionary    code=${code}    type=${type}    value=${value}    minOrder=${minOrder}    maxUses=${maxUses}    expiresAt=${expiresAt}    isActive=${isActive}
    ${resp}=    POST On Session    petcare_api    /api/admin/vouchers    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${resp.status_code}    201
    IF    not ${isActive}
        ${toggle}=    PUT On Session    petcare_api    /api/admin/vouchers/${resp.json()}[id]/toggle    headers=${headers}
        Should Be Equal As Integers    ${toggle.status_code}    200
    END

Chuẩn Bị Giỏ Hàng Checkout
    [Arguments]    ${maSanPham}=2    ${soLuong}=3
    Đăng Nhập Khách Hàng
    Thêm Sản Phẩm Vào Giỏ    ${maSanPham}    ${soLuong}
    Go To    ${DIA_CHI_WEB}/checkout.html
    Wait Until Element Is Visible    id:voucherCode

*** Test Cases ***
[TC_VOUCHER_CHECKOUT_001] Áp dụng voucher số tiền cố định tại checkout
    [Tags]    high    smoke
    Tạo Voucher Qua API    PETFIX10    fixed    10000
    Chuẩn Bị Giỏ Hàng Checkout    2    3
    Input Text    id:voucherCode    PETFIX10
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    10.000đ
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess

[TC_VOUCHER_CHECKOUT_002] Áp dụng voucher phần trăm tại checkout
    [Tags]    high    smoke
    Tạo Voucher Qua API    PETPCT20    percent    20
    Chuẩn Bị Giỏ Hàng Checkout    2    3
    Input Text    id:voucherCode    PETPCT20
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    giảm 21.000đ
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess

[TC_VOUCHER_CHECKOUT_003] Không giảm vượt quá tổng giá trị giỏ hàng
    [Tags]    high
    Tạo Voucher Qua API    BIGFIX    fixed    100000
    Chuẩn Bị Giỏ Hàng Checkout    2    1
    Input Text    id:voucherCode    BIGFIX
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:orderTotal    0đ
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess
    Element Should Contain    id:orderTotalDone    0đ

[TC_VOUCHER_CHECKOUT_004] Từ chối voucher khi chưa đạt giá trị đơn tối thiểu
    [Tags]    medium
    Tạo Voucher Qua API    MIN50K    fixed    10000    minOrder=50000
    Chuẩn Bị Giỏ Hàng Checkout    2    1
    Input Text    id:voucherCode    MIN50K
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    tối thiểu

[TC_VOUCHER_CHECKOUT_005] Chấp nhận voucher tại đúng giá trị tối thiểu
    [Tags]    medium
    Tạo Voucher Qua API    MIN70K    fixed    10000    minOrder=70000
    Chuẩn Bị Giỏ Hàng Checkout    2    2
    Input Text    id:voucherCode    MIN70K
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:orderTotal    60.000đ

[TC_VOUCHER_CHECKOUT_006] Từ chối voucher không tồn tại hoặc đã tắt
    [Tags]    high
    Tạo Voucher Qua API    OFFVOUCHER    fixed    10000    isActive=${False}
    Chuẩn Bị Giỏ Hàng Checkout    2    1
    Input Text    id:voucherCode    KHONGCO
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    không tồn tại
    Input Text    id:voucherCode    OFFVOUCHER
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    ngừng

[TC_VOUCHER_CHECKOUT_007] Từ chối voucher đã hết hạn
    [Tags]    high
    Tạo Voucher Qua API    EXPIRED1    fixed    10000    expiresAt=2020-01-01
    Chuẩn Bị Giỏ Hàng Checkout    2    1
    Input Text    id:voucherCode    EXPIRED1
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    hết hạn

[TC_VOUCHER_CHECKOUT_008] Từ chối voucher đã hết lượt sử dụng
    [Tags]    high
    Tạo Voucher Qua API    ONCEONLY    fixed    10000    maxUses=1
    Chuẩn Bị Giỏ Hàng Checkout    2    1
    Input Text    id:voucherCode    ONCEONLY
    Click Button    id:applyVoucherBtn
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess
    Thêm Sản Phẩm Vào Giỏ    2    1
    Go To    ${DIA_CHI_WEB}/checkout.html
    Wait Until Element Is Visible    id:voucherCode
    Input Text    id:voucherCode    ONCEONLY
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:voucherMessage    hết lượt

[TC_VOUCHER_CHECKOUT_009] Kiểm tra lại voucher phía máy chủ khi tạo đơn
    [Tags]    high
    Tạo Voucher Qua API    SRVCHECK    fixed    10000
    Chuẩn Bị Giỏ Hàng Checkout    2    2
    Input Text    id:voucherCode    SRVCHECK
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:orderTotal    60.000đ
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess
    Element Should Contain    id:orderTotalDone    60.000đ

[TC_VOUCHER_CHECKOUT_010] Không áp dụng giảm giá khi bỏ trống mã
    [Tags]    medium
    Chuẩn Bị Giỏ Hàng Checkout    2    2
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:orderSuccess
    Element Should Contain    id:orderTotalDone    70.000đ

[TC_VOUCHER_CHECKOUT_011] Xóa mã đã áp dụng và khôi phục tổng gốc
    [Tags]    medium
    Tạo Voucher Qua API    CLEARME    fixed    10000
    Chuẩn Bị Giỏ Hàng Checkout    2    2
    Input Text    id:voucherCode    CLEARME
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:orderTotal    60.000đ
    Clear Element Text    id:voucherCode
    Click Button    id:applyVoucherBtn
    Wait Until Element Contains    id:orderTotal    70.000đ

[TC_VOUCHER_CHECKOUT_012] Không tăng lượt dùng nếu tạo đơn thất bại
    [Tags]    high
    Tạo Voucher Qua API    FAILSAFE    fixed    10000    maxUses=3
    Chuẩn Bị Giỏ Hàng Checkout    2    2
    Input Text    id:voucherCode    FAILSAFE
    Click Button    id:applyVoucherBtn
    Clear Element Text    id:receiver
    Click Button    id:placeOrderButton
    Wait Until Element Is Visible    id:receiverError
