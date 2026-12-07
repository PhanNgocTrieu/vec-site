// Writes the fake Excel files used to test importing people (004 T001, T017).
// Every name, phone number and email here is invented. Run: node fake-data/imports/make-samples.mts
import writeExcelFile from "write-excel-file/node";

const dir = new URL(".", import.meta.url).pathname;
const HEADERS = [
    "Họ tên",
    "Tên khác",
    "Giới tính",
    "Ngày sinh",
    "Điện thoại",
    "Email",
    "Địa chỉ",
    "Đức tin",
    "Ghi chú",
];
const date = (iso: string) => ({
    type: Date,
    value: new Date(`${iso}T00:00:00Z`),
    format: "dd/mm/yyyy",
});

// A clean file: dates as real date cells, phones as text (leading 0 kept).
const sample = [
    HEADERS,
    [
        "Nguyễn Văn An",
        "Andy",
        "Nam",
        date("1990-05-17"),
        "0900000101",
        "an.nguyen@vision-fake.test",
        "1 Đường Giả, Đà Nẵng",
        "Tín hữu",
        null,
    ],
    [
        "Trần Thị Bích",
        null,
        "Nữ",
        date("1985-12-01"),
        "0900 000 102",
        "bich.tran@vision-fake.test",
        null,
        "Tín hữu",
        "Ghi chú giả",
    ],
    [
        "Lê Đức Đạt",
        "David",
        "Nam",
        null,
        "+84 900 000 103",
        null,
        null,
        "Thân hữu",
        null,
    ],
    [
        "Emily Fake",
        null,
        "Nữ",
        date("2001-02-28"),
        null,
        "emily@vision-fake.test",
        null,
        "Thân hữu",
        null,
    ],
];

// Problems an exported church list often has: phones typed as numbers (the leading 0 is
// lost), dates typed as text, an empty row in the middle, a row with only spaces, a bad
// email and a missing name.
const withErrors = [
    HEADERS,
    [
        "Phạm Minh Châu",
        null,
        "Nữ",
        "03/04/1995",
        900000104,
        "chau@vision-fake.test",
        null,
        "Tín hữu",
        null,
    ],
    [
        "Hoàng Gia Huy",
        null,
        "Nam",
        "1992-11-30",
        900000105,
        "not-an-email",
        null,
        "Tín hữu",
        null,
    ],
    [null, null, null, null, null, null, null, null, null],
    ["   ", null, null, null, null, null, null, null, null],
    [
        null,
        null,
        "Nam",
        "31/02/1990",
        "0900000106",
        null,
        null,
        "Tín hữu",
        null,
    ],
    [
        "Võ Thị Hồng",
        null,
        "Nữ",
        date("1979-07-09"),
        "0900.000.107",
        null,
        null,
        "Không rõ",
        null,
    ],
];

await writeExcelFile(sample, { sheet: "Danh sách" }).toFile(
    `${dir}people-sample.xlsx`,
);
await writeExcelFile(withErrors, { sheet: "Danh sách" }).toFile(
    `${dir}people-with-errors.xlsx`,
);
console.log("Wrote people-sample.xlsx and people-with-errors.xlsx");
