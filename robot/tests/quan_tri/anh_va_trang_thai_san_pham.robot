*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử bật/tắt trạng thái và upload ảnh sản phẩm (TC_ADMIN_PRODUCT_STATUS_001->002, TC_ADMIN_PRODUCT_IMAGE_001->006).
Force Tags        quan_tri    san_pham_nang_cao

*** Variables ***
${PNG_1X1_BASE64}    data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=

*** Keywords ***
Lấy Token Đăng Nhập
    [Arguments]    ${email}    ${password}
    Create Session    petcare_api    ${DIA_CHI_WEB}
    &{body}=    Create Dictionary    email=${email}    password=${password}
    ${resp}=    POST On Session    petcare_api    /api/auth/login    json=${body}
    Should Be Equal As Integers    ${resp.status_code}    200
    ${token}=    Set Variable    ${resp.json()}[token]
    RETURN    ${token}

*** Test Cases ***
[TC_ADMIN_PRODUCT_STATUS_001] Ẩn sản phẩm khỏi cửa hàng bằng thao tác bật tắt
    [Tags]    high    smoke    trang_thai_sp
    Đăng Nhập Quản Trị Viên
    Wait Until Element Is Visible    id:adminProductList
    Click Element    xpath://*[@id="adminProductList"]//tr[contains(.,'Pate cho mèo')]//button[contains(@class,'toggle-product') and normalize-space()='Ẩn']
    Wait Until Element Contains    id:productMessage    Đã
    Go To    ${DIA_CHI_WEB}/index.html
    Wait Until Element Is Visible    id:searchInput
    Input Text    id:searchInput    Pate cho mèo
    Click Button    id:applyFilter
    Wait Until Element Is Visible    id:emptyMessage

[TC_ADMIN_PRODUCT_STATUS_002] Mở bán lại sản phẩm đã ẩn
    [Tags]    high    trang_thai_sp
    Đăng Nhập Quản Trị Viên
    Wait Until Element Is Visible    id:adminProductList
    Click Element    xpath://*[@id="adminProductList"]//tr[contains(.,'Pate cho mèo')]//button[contains(@class,'toggle-product') and normalize-space()='Ẩn']
    Wait Until Element Contains    id:productMessage    Đã
    Click Element    xpath://*[@id="adminProductList"]//tr[contains(.,'Pate cho mèo')]//button[contains(@class,'toggle-product') and normalize-space()='Hiện']
    Wait Until Element Contains    id:productMessage    Đã
    Go To    ${DIA_CHI_WEB}/index.html
    Wait Until Element Is Visible    id:searchInput
    Input Text    id:searchInput    Pate cho mèo
    Click Button    id:applyFilter
    Wait Until Element Contains    id:resultCount    1 sản phẩm

[TC_ADMIN_PRODUCT_IMAGE_001] Tải ảnh PNG hợp lệ và lưu vào sản phẩm
    [Tags]    high    smoke    anh_san_pham
    ${token}=    Lấy Token Đăng Nhập    admin@petcare.vn    Admin123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    &{body}=    Create Dictionary    data=${PNG_1X1_BASE64}
    ${resp}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${resp.status_code}    201
    Should Contain    ${resp.json()}[url]    /uploads/

[TC_ADMIN_PRODUCT_IMAGE_002] Tải ảnh JPEG, WEBP và GIF hợp lệ
    [Tags]    medium    anh_san_pham
    ${token}=    Lấy Token Đăng Nhập    admin@petcare.vn    Admin123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    FOR    ${mime}    ${ext}    ${b64}    IN
    ...    image/jpeg    jpg    /9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=
    ...    image/webp    webp    UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=
    ...    image/gif    gif    R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7
        &{body}=    Create Dictionary    data=data:${mime};base64,${b64}
        ${resp}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}
        Should Be Equal As Integers    ${resp.status_code}    201
        Should End With    ${resp.json()}[url]    .${ext}
    END

[TC_ADMIN_PRODUCT_IMAGE_003] Từ chối tệp tải lên không phải định dạng ảnh hỗ trợ
    [Tags]    medium    anh_san_pham
    ${token}=    Lấy Token Đăng Nhập    admin@petcare.vn    Admin123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    &{body}=    Create Dictionary    data=data:application/pdf;base64,JVBERi0xLjQ=
    ${resp}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}    expected_status=400
    Should Be Equal As Integers    ${resp.status_code}    400

[TC_ADMIN_PRODUCT_IMAGE_004] Từ chối ảnh lớn hơn 3 MB
    [Tags]    high    anh_san_pham
    ${token}=    Lấy Token Đăng Nhập    admin@petcare.vn    Admin123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    ${big_b64}=    Evaluate    'A' * 4200000
    &{body}=    Create Dictionary    data=data:image/png;base64,${big_b64}
    ${resp}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}    expected_status=any
    Should Be True    ${resp.status_code} in [400, 413]

[TC_ADMIN_PRODUCT_IMAGE_005] Phục vụ ảnh tải lên qua máy chủ web
    [Tags]    high    anh_san_pham
    ${token}=    Lấy Token Đăng Nhập    admin@petcare.vn    Admin123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    &{body}=    Create Dictionary    data=${PNG_1X1_BASE64}
    ${resp}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}
    Should Be Equal As Integers    ${resp.status_code}    201
    ${img_url}=    Set Variable    ${resp.json()}[url]
    ${get_resp}=    GET On Session    petcare_api    ${img_url}
    Should Be Equal As Integers    ${get_resp.status_code}    200

[TC_ADMIN_PRODUCT_IMAGE_006] Từ chối tải ảnh không có quyền admin
    [Tags]    high    anh_san_pham
    Create Session    petcare_api    ${DIA_CHI_WEB}
    &{body}=    Create Dictionary    data=${PNG_1X1_BASE64}
    ${resp1}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    expected_status=401
    Should Be Equal As Integers    ${resp1.status_code}    401
    ${token}=    Lấy Token Đăng Nhập    khach@petcare.vn    Khach123
    &{headers}=    Create Dictionary    Authorization=Bearer ${token}
    ${resp2}=    POST On Session    petcare_api    /api/admin/upload    json=${body}    headers=${headers}    expected_status=403
    Should Be Equal As Integers    ${resp2.status_code}    403
