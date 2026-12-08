# Personal Stock Quote

**The Personal Stock Quote Project** is a full-stack equity research and AI financial statement analysis platform built with React, TypeScript, Python, and SQLite. It brings together live stock quotes, interactive price and historical P/E charts, and sector-relative fundamental benchmarks alongside an AI-powered PDF earnings analyzer. Analyzed reports are saved in a normalized relational database, making it easy to track and compare quarterly deliverables—such as revenue, margins, free cash flow, EPS, and overall grades—over time or across competing companies.

## Home Page:
### Price History + Data 
![Stock Quote Page](media/HomePage%20-%20Price%20History.png)
- Interactive Navigation Bar on the right
- Price History chart in the middle
- Key Data section on the right

### PE Chart + Data
![Historical P/E Chart](media/HomePage%20-%20PE%20Chart.png)
- Historical PE Chart on top, which can view PE Ratios through a selectable time period
- More Financial Data on the bottom

## Analyzer Page
### Drag and Drop AI Financial Report Analyzer
![Analyzer](media/Analyzer%20Page%20-%20Default%20Screen.png)
- Saves the analyzed report into an SQLite database

### Output
![Analyzer](media/Analyzer%20Page%20-%20Output.png)

### Comparison With Other Quarters
![Analyzer](media/Analyzer%20Page%20-%20Output%20+%20Comparison.png)
- Works if the desired quarter to be compared with has already been passed through the analyzer.
