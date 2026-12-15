# lelandquarterly.github.io

Website for Stanford undergraduate literary magazine Leland Quarterly.

## Where things live

```
index.html, masthead.html, issues.html, join.html, submit.html   the site's pages
read.html                  the flipbook reader that opens an issue
issues/                    issue PDFs
assets/
  images/                  banner, logo, favicon and other site images
    archive/               old images the site no longer uses
  bio-pictures/
    2026-27/               masthead photos, one folder per academic year
  css/                     stylesheets
  js/                      scripts for the issues page and flipbook
```

## Adding an issue

Put the PDF in `issues/`, named `v<volume> i<issue> <season> <year>.pdf`, for example
`v21 i2 winter 2027.pdf`. For an issue spanning two quarters, join the seasons with a
hyphen: `v6 i2 winter-spring 2012.pdf`. It appears on the issues page automatically.

## Updating the masthead for a new year

1. Make a new folder for the year in `assets/bio-pictures/`, for example `2027-28/`. Keep the
   older folders so past photos stay archived.
2. Add each person's photo named after them in lowercase with hyphens, for example
   `jane-doe.jpg`. No need to crop: the page fits each photo into its box and only trims
   what doesn't fit. Shrink large photos to about 1000 pixels on the long side first.
3. In `masthead.html`, update the names, change `BIO_PICTURES` in the script at the bottom of
   the page to the new folder, and update the bios listed in `PEOPLE` there.
4. Move last year's masthead into the "past mastheads" list on the same page.
