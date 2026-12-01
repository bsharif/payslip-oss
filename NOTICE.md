# Independence statement

This repository is an independent implementation.

- No source code, user-interface text, assets, or design from any commercial
  application has been copied into it.
- The calculation engine is written against HMRC and NHS Employers published
  tables, plus standard UK payroll rules.
- Any behavioural comparison performed against another application was used only
  to choose between options the published rules leave open (for example, the
  order in which deductions are applied, or how an unknown loan plan is
  reported). Those choices are recorded in `README.md` as design decisions and
  are implemented here in original code.

If a future contribution cannot be justified on this basis, it does not belong
in this repository.

## Data

Tax and pension figures are public-domain government and NHS publications. They
are reproduced here as configuration data, not as third-party creative content.

## Trademarks

No third-party product name or logo is used. The project name is deliberately
generic.
