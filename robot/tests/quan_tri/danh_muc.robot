*** Settings ***
Resource          ../../resources/dung_chung.resource
Test Setup        Chuẩn Bị Ca Kiểm Thử
Test Teardown     Close Browser
Documentation     Kiểm thử quản trị danh mục sản phẩm (TC_ADMIN_CATEGORY_001 -> 007).
Force Tags        quan_tri    danh_muc

*** Test Cases ***
[TC_ADMIN_CATEGORY_001] Xem danh sách danh mục và số sản phẩm
    [Tags]    medium    smoke
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:adminCategoryList
    Element Should Contain    id:adminCategoryList    Thức ăn

[TC_ADMIN_CATEGORY_002] Tạo danh mục mới hợp lệ
    [Tags]    high    smoke
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:cName
    Input Text    id:cName    Đồ dùng du lịch
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:categoryMessage    Đã thêm danh mục
    Element Should Contain    id:adminCategoryList    Đồ dùng du lịch
    Click Element    id:tabProducts
    Select From List By Label    id:pCategory    Đồ dùng du lịch

[TC_ADMIN_CATEGORY_003] Từ chối tên danh mục trống hoặc quá ngắn, quá dài
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:cName
    Click Button    id:saveCategoryButton
    Wait Until Element Is Visible    id:cNameError
    Input Text    id:cName    A
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:cNameError    2 đến 50 ký tự
    ${ten51}=    Evaluate    'A' * 51
    Input Text    id:cName    ${ten51}
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:cNameError    2 đến 50 ký tự

[TC_ADMIN_CATEGORY_004] Từ chối tên danh mục trùng không phân biệt hoa thường
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:cName
    Input Text    id:cName    Đồ dùng du lịch
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:categoryMessage    Đã thêm danh mục
    Input Text    id:cName    đỒ DÙNG DU LỊCH
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:cNameError    tồn tại

[TC_ADMIN_CATEGORY_005] Sửa tên danh mục và giữ liên kết sản phẩm
    [Tags]    high
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:adminCategoryList
    Click Element    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Thức ăn')]//button[contains(.,'Sửa')]
    Input Text    id:cName    Đồ chăm sóc thú cưng
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:categoryMessage    Đã cập nhật danh mục
    Element Should Contain    id:adminCategoryList    Đồ chăm sóc thú cưng
    Go To    ${DIA_CHI_WEB}/index.html
    Wait Until Element Is Visible    id:categoryFilter
    Select From List By Label    id:categoryFilter    Đồ chăm sóc thú cưng

[TC_ADMIN_CATEGORY_006] Không cho xóa danh mục còn sản phẩm
    [Tags]    high
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:adminCategoryList
    Click Element    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Thức ăn')]//button[contains(.,'Xóa')]
    Wait Until Element Contains    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Thức ăn')]    Bấm lại để xóa
    Click Element    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Thức ăn')]//button[contains(.,'Bấm lại để xóa')]
    Wait Until Element Contains    id:categoryError    đang có sản phẩm

[TC_ADMIN_CATEGORY_007] Xóa danh mục trống
    [Tags]    medium
    Đăng Nhập Quản Trị Viên
    Click Element    id:tabCategories
    Wait Until Element Is Visible    id:cName
    Input Text    id:cName    Danh mục tạm
    Click Button    id:saveCategoryButton
    Wait Until Element Contains    id:categoryMessage    Đã thêm danh mục
    Click Element    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Danh mục tạm')]//button[contains(.,'Xóa')]
    Wait Until Element Contains    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Danh mục tạm')]    Bấm lại để xóa
    Click Element    xpath://*[@id="adminCategoryList"]//tr[contains(.,'Danh mục tạm')]//button[contains(.,'Bấm lại để xóa')]
    Wait Until Element Contains    id:categoryMessage    Đã xóa danh mục
    Element Should Not Contain    id:adminCategoryList    Danh mục tạm
