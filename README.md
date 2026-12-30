# ServiceNow CMDB Troubleshooting Lab

## Incident Scenario

A CMDB data quality degradation was reported within the logistics platform following a recent data import, resulting in unreliable change impact assessments and potentially inaccurate service dependency information. Initial investigation focuses on identifying incomplete Configuration Item (CI) attributes, potential duplicate records, stale discovery data, missing or incorrect CI relationships, and inconsistencies between CMDB records and authoritative data sources.

## Objective

To identify, investigate, and resolve CMDB data quality issues through structured technical procedures, ensuring data accuracy, configuration integrity, reliable service dependencies, and effective change impact analysis while maintaining production stability and minimizing operational risks.

## 1. CMDB Diagnostic Execution Prerequisites

- Log in to your ServiceNow Personal Developer Instance (PDI). Click All and search for Scripts - Background. Open System Definition \> Scripts - Background.

- Select Global scope if available. Confirm that you have authorized access to run scripts and read CMDB server and relationship records.

- Go to the full script in Section 8. Copy it from the first comment through the final })(); line. Paste the entire script into the background script editor.

- Change the MODE variable near the top to INVENTORY. Leave CI_IDS empty for the first PDI sample. Click Run script. Read the output beneath the execution result.

**Script Execution Parameters**

```javascript
var MODE = 'INVENTORY';
var CI_IDS = '';
var LIMIT = 50;
var REL_LIMIT = 500;
var DAYS = 30;
```

### Pre-Execution Validation

- The script uses GlideRecordSecure and no insert(), update() or delete() calls. It samples up to 50 operational servers; it is not an entire CMDB audit.

- For a real production incident, use approved affected CI sys_ids in CI_IDS (maximum 50), confirm local operational status choice value and read access, and follow production execution policy.

- Illustrative examples are based on simulated data; the embedded screenshots show captured ServiceNow execution results. Actual output depends on your records, permissions, fields, and source data.

### CMDB Inventory Execution Results

**Script Execution & Output Verification**

![Inventory diagnostic script — part 1](media/image1.png)

![Inventory diagnostic script — part 2](media/image2.png)

![Server inventory execution results](media/image3.png)

The following screenshot captures the CMDB inventory execution results, including operational server names, IP addresses, and associated CI Sys IDs. The collected evidence serves as a baseline for subsequent data completeness assessment, root cause analysis, remediation, and post-resolution validation.

Multiple operational server records returned null IP addresses, indicating potential CMDB data completeness issues that require further investigation.

## 2. Inventory and Data Quality Validation

### Step 1: Initial Configuration Data Assessment

Retrieve operational server CIs from the CMDB and establish the baseline for subsequent data quality investigations.

**Mode:** `var MODE = 'INVENTORY';`

Run the complete script. It prints the sampled operational CI count, a comma-separated CI_IDS list, and up to five names and IDs. For later checks, copy the actual CI_IDS value from your output into the configuration line (inside single quotes) so you reuse the same sample.

The screenshots below show the captured execution.

**Script Execution & Output Verification**

![Initial configuration assessment script](media/image4.png)

![Initial configuration assessment results](media/image5.png)

**If you see zero:** Open cmdb_ci_server.list in the navigator. Check that server records exist, whether status is Operational, and whether your user can read them. Do not continue with an empty population.

### Step 2 — CI Data Completeness Assessment

Identify missing critical attributes within operational server CIs and calculate the CMDB data completeness percentage.

**Mode:** `var MODE = 'COMPLETENESS';`

Run the complete script again. It checks name, IP address, OS, support group, and operational status for every sampled server.

**Script Execution & Output Verification**

![Completeness diagnostic script — part 1](media/image6.png)

![Completeness diagnostic script — part 2](media/image7.png)

![Completeness execution results](media/image8.png)

**Diagnostics Result Interpretation:** The captured execution reports 0/5 (0.0%) complete operational servers. All five sampled servers require investigation. The output identifies the exact sys_id and missing attributes.

**Troubleshoot:** Open cmdb_ci_server.list. Filter Sys ID is the ID reported. Inspect the missing fields, Discovery source, recent import, and CI history. Confirm the correct value from the owner or authoritative source.

**Verification:** Only edit a CI you are authorized to change and populate the confirmed missing field. For production, use approved reconciliation/source correction under change control. Rerun COMPLETENESS and compare the same sample.

## 3. CMDB Data Redundancy and Timeline Analysis

### Step 3: Duplicate CI Detection

Identify potential duplicate Configuration Items within the CMDB by comparing server names, IP addresses, and serial numbers.

**Mode:** `var MODE = 'DUPLICATES';`

Execute the script. It groups non-blank normalized names, IP addresses, and serial numbers within your sample. It prints candidate groups and both IDs for review.

**Script Execution & Output Verification**

![Duplicate candidate diagnostic script](media/image9.png)

![Duplicate candidate execution results](media/image10.png)

**Troubleshoot:** Open both records. Compare class, serial, physical/cloud device ID, discovery source, last discovered, asset and relationships. Search beyond the sample using approved filters. Matching name alone is insufficient.

**Verification:** Use the approved duplicate remediation/IRE workflow after owner confirmation; choose the authoritative survivor, preserve references and review dependencies. Never merge automatically. Rerun and check that candidate records do not recur.

### Step 4: CI Discovery Timeliness Validation

Evaluate the currency of server configuration data by identifying CIs that have not been discovered within the established 30-day threshold, ensuring that CMDB records accurately reflect the current infrastructure environment.

**Mode:** `var MODE = 'STALE';`

Execute the complete script. The default threshold is 30 days for servers. It uses last_discovered, not the generic record update time. Empty discovery dates are unknown.

**Script Execution & Output Verification**

![Discovery freshness diagnostic script — part 1](media/image11.png)

![Discovery freshness diagnostic script — part 2](media/image12.png)

![Discovery freshness execution results](media/image13.png)

**Troubleshoot:** Open Discovery Status in the navigator. Find the affected CI or corresponding discovery run. Review failed schedules, credentials, MID Server connectivity, IP range, patterns, and identification issues. If Discovery is not installed, use the approved inventory source.

**Verification:** Correct the cause with the Discovery team, then run authorized targeted discovery or refresh the source. Rerun STALE. Do not retire a CI without lifecycle confirmation.

## 4. CMDB Relationship and Data Integrity Validation

### Step 5: CI Relationships Integrity Assessment

Evaluate CI relationship coverage by identifying operational servers without visible usable parent or child relationships and detecting potentially defective dependency mappings.

**Mode:** `var MODE = 'RELATIONSHIPS';`

Run the complete script. It searches for relationships where the selected CI is either the parent or child. Results are limited to 500 relationships; a cap warning means narrow your CI_IDS before interpreting coverage.

![Relationship diagnostic script — part 1](media/image14.png)

![Relationship diagnostic script — part 2](media/image15.png)

![Relationship diagnostic script — part 3](media/image16.png)

![Relationship coverage execution results](media/image17.png)

**Troubleshoot:** Open cmdb_rel_ci.list. Filter Parent is the reported CI OR Child is the reported CI. Review direction, type, endpoint resolution, duplicate relationship rows and whether the topology should include the CI.

**Verification:** Ask the application/service owner to confirm the correct dependency, then repair the source or approved relationship. Rerun and validate actual change impact analysis. This script checks visible nonblank links, not the correctness of all dependencies.

### Step 6: CI Data Accuracy and Attribute Validation

Assess the integrity of server configuration attributes by identifying missing, invalid, or inconsistent hardware and operating system information that may affect CMDB reliability.

**Mode:** `var MODE = 'ACCURACY';`

Run the complete script. It flags missing OS and unavailable, missing or nonpositive CPU/RAM values. These signal potential errors; the script does not invent an independent accuracy score.

**Script Execution and Results**

![Accuracy review diagnostic script — part 1](media/image18.png)

![Accuracy review diagnostic script — part 2](media/image19.png)

![Accuracy review execution results](media/image20.png)

**Troubleshoot:** Compare the CI with the Discovery payload or authoritative inventory. Check CPU, RAM, OS/version and identity. If sources conflict, review IRE identification and reconciliation settings with the CMDB owner.

**Verification:** Correct the source or reconciliation rule under approval. Run the same audit and compare actual values against the authoritative source.

## 5. CMDB Health Validation and Reporting

Consolidate individual CMDB diagnostic assessments into a comprehensive health summary to evaluate configuration data completeness, duplication, discovery freshness, relationship coverage, and potential attribute accuracy issues.

**Mode:** `var MODE = 'ALL';`

Run ALL using the baseline CI_IDS. Save the initial output, perform approved remediation, and rerun to compare.

### Consolidated CMDB Health Execution Results

![Baseline CMDB health summary](media/image21.png)

### Post Remediation Health Validation

Validate the effectiveness of corrective actions by reassessing CMDB completeness, duplicate candidates, discovery freshness, relationship coverage, and configuration attributes after remediation.

The following screenshot records a repeat execution. Its indicators remain unchanged from the baseline: completeness 0.0%, duplicate key groups 0, recent discovery evidence 20.0%, visible link coverage 40.0%, and accuracy review candidates 4. It does not demonstrate successful remediation. Repeat the assessment after approved corrective actions and confirm improvement against the baseline.

![Repeated CMDB health summary](media/image22.png)

Record any approved cohort changes. Clean candidate checks do not prove CMDB-wide accuracy.

## 6. Script Execution Error Analysis and Resolution

The following guidelines describe common errors encountered during CMDB diagnostic script execution, their potential causes, and recommended corrective actions.

| **Error message**                          | **Potential cause**                                                                                                                 | **Recommended resolution**                                                                                                                                     |
|--------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **STOP: No readable matching CIs**         | No records match the specified query conditions, incorrect operational status, invalid CI identifiers, or insufficient permissions. | Verify CI availability in the cmdb_ci_server table, review query conditions, and confirm read access permissions.                                              |
| **STOP: Missing field / Unreadable field** | The requested attribute does not exist in the selected CI class or field-level ACLs restrict access.                                | Review the ServiceNow System Dictionary, validate field definitions, and confirm the required permissions with the platform administrator.                     |
| **STOP: Invalid CI_IDS**                   | Incorrect Sys ID format, additional spaces, invalid characters, or an excessive number of CI identifiers.                           | Provide valid 32-character hexadecimal Sys IDs separated by commas, without spaces, and ensure the number of identifiers does not exceed the configured limit. |
| **Relationship processing limit exceeded** | The number of associated CI relationships exceeds the configured limit of 500 records.                                              | Restrict the investigation to a smaller group of affected CIs and rerun the relationship assessment before evaluating coverage.                                |

## 7. Incident Closure and Final Validation

Upon completion of remediation activities, re-execute the CMDB diagnostic assessments and compare the results against the initial baseline.

- Verify configuration data completeness, accuracy, discovery freshness, and CI relationships.

- Document affected CI identifiers, root cause, corrective actions, and associated change requests.

- Attach pre-remediation and post-remediation execution results to the incident record.

- Escalate unresolved issues to the appropriate CMDB, Discovery, or Integration support teams.

- Establish follow-up monitoring and preventive measures.

Proceed with incident closure after successful validation and confirmation that production stability has been maintained.

## 8. Consolidated CMDB Diagnostic JavaScript

Copy the complete script into **Scripts - Background** in Global scope. Set `MODE` and `CI_IDS` for the required assessment. Follow the execution prerequisites in Section 1. This diagnostic is read-only; it does not perform remediation.

```javascript
// ServiceNow Global Scripts - Background. Read-only diagnostic.
// MODE: INVENTORY, COMPLETENESS, DUPLICATES, STALE, RELATIONSHIPS,
//       ACCURACY, or ALL (runs all checks and prints a summary).
(function () {
    var MODE = 'ALL';
    var CI_IDS = ''; // Empty = first 50 operational servers in a PDI.
    var LIMIT = 50;
    var REL_LIMIT = 500;
    var DAYS = 30;
    var rows = [], ids = [], summary = [];
    function print(s) { gs.print(s); }
    function section(s) { print('\n=== ' + s + ' ==='); }
    function pct(n, d) {
        return d ? (100 * n / d).toFixed(1) + '%' : 'N/A';
    }
    function check(m) { return MODE === m || MODE === 'ALL'; }
    function requireField(gr, f) {
        if (!gr.isValidField(f)) throw 'Missing field: ' + f;
    }
    function read(gr, f) {
        if (!gr.isValidField(f)) return null;
        if (!gr.getElement(f).canRead()) throw 'Unreadable field: ' + f;
        return gr.getValue(f) || '';
    }
    function label(r) { return r.name || '(unnamed)'; }
    function normalize(s) {
        return String(s || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    }
    try {
        if (!/^(INVENTORY|COMPLETENESS|DUPLICATES|STALE|RELATIONSHIPS|ACCURACY|ALL)$/.test(MODE))
            throw 'Invalid MODE';
        if (CI_IDS && (!/^[a-f0-9]{32}(,[a-f0-9]{32})*$/i.test(CI_IDS) ||
            CI_IDS.split(',').length > LIMIT)) throw 'Invalid CI_IDS';
        var gr = new GlideRecordSecure('cmdb_ci_server');
        if (!gr.isValid()) throw 'Server table unavailable';
        var required = ['name','ip_address','os','support_group','operational_status'];
        var fields = required.concat(['serial_number','last_discovered',
            'sys_updated_on','discovery_source','cpu_count','ram']);
        for (var f=0; f<required.length; f++) requireField(gr, required[f]);
        gr.addQuery('operational_status','1'); // Verify local choice value.
        if (CI_IDS) gr.addQuery('sys_id','IN',CI_IDS);
        gr.orderBy('sys_id'); gr.setLimit(LIMIT); gr.query();
        while (gr.next()) {
            var r = {id: gr.getUniqueValue()};
            for (var j=0; j<fields.length; j++) r[fields[j]] = read(gr,fields[j]);
            rows.push(r); ids.push(r.id);
        }
        section('INVENTORY');
        print('Operational servers assessed: ' + rows.length);
        print('CI_IDS=' + ids.join(','));
        if (!rows.length) { print('STOP: No readable matching CIs.'); return; }
        if (check('INVENTORY')) {
            for (var i=0; i<Math.min(5,rows.length); i++)
                print(label(rows[i]) + ' sys_id=' + rows[i].id);
        }
        if (check('COMPLETENESS')) {
            section('COMPLETENESS');
            var complete = 0;
            for (var i=0; i<rows.length; i++) {
                var missing = [];
                for (var j=0; j<required.length; j++)
                    if (!normalize(rows[i][required[j]])) missing.push(required[j]);
                if (!missing.length) complete++;
                else print(label(rows[i]) + ' sys_id=' + rows[i].id +
                    ' missing: ' + missing.join(', '));
            }
            print('Complete: ' + complete + '/' + rows.length + ' (' +
                  pct(complete,rows.length) + ')');
            summary.push('Completeness: ' + pct(complete,rows.length));
        }
        if (check('DUPLICATES')) {
            section('DUPLICATE CANDIDATES');
            var keys = ['name','ip_address','serial_number'], groups = 0;
            for (var k=0; k<keys.length; k++) {
                var key = keys[k], map = {};
                if (rows[0][key] === null) { print(key + ': unavailable'); continue; }
                for (var i=0; i<rows.length; i++) {
                    var v = normalize(rows[i][key]);
                    if (!v) continue;
                    var mk = ':' + v;
                    if (!map[mk]) map[mk] = [];
                    map[mk].push(rows[i].id);
                }
                for (var m in map) {
                    if (!map.hasOwnProperty(m) || map[m].length < 2) continue;
                    groups++;
                    print(key + '=' + m.substring(1) + ' count=' + map[m].length);
                    print('  sys_ids=' + map[m].join(','));
                }
            }
            print('Candidate key groups: ' + groups);
            summary.push('Duplicate key groups (not confirmed duplicates): ' + groups);
        }
        if (check('STALE')) {
            section('DISCOVERY FRESHNESS');
            var cutoff = new GlideDateTime(); cutoff.addDaysUTC(-DAYS);
            var fresh=0, stale=0, unknown=0;
            for (var i=0; i<rows.length; i++) {
                var r = rows[i];
                if (!r.last_discovered) {
                    unknown++; print(label(r) + ' sys_id=' + r.id + ' UNKNOWN last_discovered');
                } else if (new GlideDateTime(r.last_discovered).getNumericValue() <
                    cutoff.getNumericValue()) {
                    stale++; print(label(r) + ' sys_id=' + r.id + ' STALE: ' + r.last_discovered);
                } else fresh++;
            }
            print('Fresh=' + fresh + ' Stale=' + stale + ' Unknown=' + unknown);
            summary.push('Recent discovery evidence: ' + pct(fresh,rows.length));
        }
        if (check('RELATIONSHIPS')) {
            section('RELATIONSHIP COVERAGE');
            var rel = new GlideRecordSecure('cmdb_rel_ci');
            if (!rel.isValid()) throw 'Relationship table unavailable';
            requireField(rel,'parent'); requireField(rel,'child'); requireField(rel,'type');
            var q = rel.addQuery('parent','IN',ids.join(','));
            q.addOrCondition('child','IN',ids.join(','));
            rel.setLimit(REL_LIMIT + 1); rel.query();
            var linked = {}, n=0, defects=0;
            while (rel.next()) {
                if (++n > REL_LIMIT) break;
                var a=read(rel,'parent'), b=read(rel,'child'), t=read(rel,'type');
                if (!a || !b || !t || a === b) { defects++; continue; }
                linked[':'+a]=true; linked[':'+b]=true;
            }
            if (n > REL_LIMIT) {
                print('STOP: More than 500 relationships; narrow CI_IDS.');
                summary.push('Relationship coverage: N/A (cap reached)');
            } else {
                var covered=0;
                for (var i=0; i<rows.length; i++) {
                    if (linked[':'+rows[i].id]) covered++;
                    else print(label(rows[i]) + ' sys_id=' + rows[i].id + ' no visible usable link');
                }
                print('Linked: ' + covered + '/' + rows.length);
                print('Blank/self-link defects: ' + defects);
                summary.push('Visible link coverage proxy: ' + pct(covered,rows.length));
            }
        }
        if (check('ACCURACY')) {
            section('ACCURACY REVIEW CANDIDATES');
            var flagged=0;
            for (var i=0; i<rows.length; i++) {
                var r=rows[i], issues=[];
                if (!r.os) issues.push('OS missing');
                if (r.cpu_count === null) issues.push('CPU field unavailable');
                else if (!(Number(r.cpu_count)>0)) issues.push('CPU missing/nonpositive');
                if (r.ram === null) issues.push('RAM field unavailable');
                else if (!(Number(r.ram)>0)) issues.push('RAM missing/nonpositive');
                if (issues.length) {
                    flagged++; print(label(r)+' sys_id='+r.id+': '+issues.join(', '));
                }
            }
            print('Records requiring review: ' + flagged);
            print('Accuracy score: N/A (compare with authoritative source)');
            summary.push('Accuracy review candidates: ' + flagged);
        }
        if (MODE === 'ALL') {
            section('SUMMARY');
            for (var i=0; i<summary.length; i++) print(summary[i]);
        }
        print('DONE: Read-only checks completed.');
    } catch (e) { gs.print('STOP: ' + e); }
})();
```
