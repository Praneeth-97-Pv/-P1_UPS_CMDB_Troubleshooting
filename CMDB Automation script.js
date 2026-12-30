//The consolidated JavaScript provides a single executable implementation for performing all CMDB diagnostic assessments. Execute the complete script within the ServiceNow Scripts - Background module while retaining the existing function structure and diagnostic logic. Configure the MODE parameter to select the required diagnostic operation and specify the affected CI identifiers using the CI_IDS parameter to define the investigation scope. The script is self-contained and does not require external script files or additional code dependencies
// ServiceNow Global Scripts - Background
// Read-only CMDB diagnostic script.
//
// MODE: INVENTORY, COMPLETENESS, DUPLICATES,
// STALE, RELATIONSHIPS, ACCURACY, or ALL.

(function () {

    // Script Execution Parameters

    var MODE = 'ALL';
    var CI_IDS = '';
    var LIMIT = 50;
    var REL_LIMIT = 500;
    var DAYS = 30;

    var rows = [];
    var ids = [];
    var summary = [];

    // Utility Functions

    function print(s) {
        gs.print(s);
    }

    function section(s) {
        print('\n=== ' + s + ' ===');
    }

    function pct(n, d) {
        return d ? (100 * n / d).toFixed(1) + '%' : 'N/A';
    }

    function check(m) {
        return MODE === m || MODE === 'ALL';
    }

    function requireField(gr, f) {
        if (!gr.isValidField(f))
            throw 'Missing field: ' + f;
    }

    function read(gr, f) {

        if (!gr.isValidField(f))
            return null;

        if (!gr.getElement(f).canRead())
            throw 'Unreadable field: ' + f;

        return gr.getValue(f) || '';
    }

    function label(r) {
        return r.name || '(unnamed)';
    }

    function normalize(s) {
        return String(s || '')
            .replace(/^\s+|\s+$/g, '')
            .toLowerCase();
    }

    try {

        // Pre-Execution Validation

        if (!/^(INVENTORY|COMPLETENESS|DUPLICATES|STALE|RELATIONSHIPS|ACCURACY|ALL)$/.test(MODE))
            throw 'Invalid MODE';

        if (CI_IDS &&
            (!/^[a-f0-9]{32}(,[a-f0-9]{32})*$/i.test(CI_IDS) ||
            CI_IDS.split(',').length > LIMIT))

            throw 'Invalid CI_IDS';

        var gr = new GlideRecordSecure('cmdb_ci_server');

        if (!gr.isValid())
            throw 'Server table unavailable';

        var required = [
            'name',
            'ip_address',
            'os',
            'support_group',
            'operational_status'
        ];

        var fields = required.concat([
            'serial_number',
            'last_discovered',
            'sys_updated_on',
            'discovery_source',
            'cpu_count',
            'ram'
        ]);

        for (var f = 0; f < required.length; f++)
            requireField(gr, required[f]);

        gr.addQuery('operational_status', '1');

        if (CI_IDS)
            gr.addQuery('sys_id', 'IN', CI_IDS);

        gr.orderBy('sys_id');
        gr.setLimit(LIMIT);
        gr.query();

        while (gr.next()) {

            var r = {
                id: gr.getUniqueValue()
            };

            for (var j = 0; j < fields.length; j++)
                r[fields[j]] = read(gr, fields[j]);

            rows.push(r);
            ids.push(r.id);
        }

        // Step 1: Initial Configuration Data Assessment

        section('INVENTORY');

        print('Operational servers assessed: ' + rows.length);
        print('CI_IDS=' + ids.join(','));

        if (!rows.length) {

            print('STOP: No readable matching CIs.');
            return;
        }

        if (check('INVENTORY')) {

            for (var i = 0; i < Math.min(5, rows.length); i++)

                print(label(rows[i]) +
                    ' sys_id=' + rows[i].id);
        }

        // Step 2: CI Data Completeness Assessment

        if (check('COMPLETENESS')) {

            section('COMPLETENESS');

            var complete = 0;

            for (var i = 0; i < rows.length; i++) {

                var missing = [];

                for (var j = 0; j < required.length; j++) {

                    if (!normalize(rows[i][required[j]]))
                        missing.push(required[j]);
                }

                if (!missing.length) {

                    complete++;

                } else {

                    print(label(rows[i]) +
                        ' sys_id=' + rows[i].id +
                        ' missing: ' + missing.join(', '));
                }
            }

            print('Complete: ' + complete + '/' +
                rows.length + ' (' +
                pct(complete, rows.length) + ')');

            summary.push('Completeness: ' +
                pct(complete, rows.length));
        }

        // Step 3: Duplicate CI Detection

        if (check('DUPLICATES')) {

            section('DUPLICATE CANDIDATES');

            var keys = [
                'name',
                'ip_address',
                'serial_number'
            ];

            var groups = 0;

            for (var k = 0; k < keys.length; k++) {

                var key = keys[k];
                var map = {};

                if (rows[0][key] === null) {

                    print(key + ': unavailable');
                    continue;
                }

                for (var i = 0; i < rows.length; i++) {

                    var v = normalize(rows[i][key]);

                    if (!v)
                        continue;

                    var mk = ':' + v;

                    if (!map[mk])
                        map[mk] = [];

                    map[mk].push(rows[i].id);
                }

                for (var m in map) {

                    if (!map.hasOwnProperty(m) ||
                        map[m].length < 2)

                        continue;

                    groups++;

                    print(key + '=' + m.substring(1) +
                        ' count=' + map[m].length);

                    print('  sys_ids=' + map[m].join(','));
                }
            }

            print('Candidate key groups: ' + groups);

            summary.push(
                'Duplicate key groups (not confirmed duplicates): '
                + groups);
        }

        // Step 4: CI Discovery Freshness Assessment

        if (check('STALE')) {

            section('DISCOVERY FRESHNESS');

            var cutoff = new GlideDateTime();
            cutoff.addDaysUTC(-DAYS);

            var fresh = 0;
            var stale = 0;
            var unknown = 0;

            for (var i = 0; i < rows.length; i++) {

                var r = rows[i];

                if (!r.last_discovered) {

                    unknown++;

                    print(label(r) +
                        ' sys_id=' + r.id +
                        ' UNKNOWN last_discovered');

                } else if (
                    new GlideDateTime(r.last_discovered)
                        .getNumericValue() <
                    cutoff.getNumericValue()) {

                    stale++;

                    print(label(r) +
                        ' sys_id=' + r.id +
                        ' STALE: ' + r.last_discovered);

                } else {

                    fresh++;
                }
            }

            print('Fresh=' + fresh +
                ' Stale=' + stale +
                ' Unknown=' + unknown);

            summary.push('Recent discovery evidence: ' +
                pct(fresh, rows.length));
        }

        // Step 5: CI Relationship Integrity Assessment

        if (check('RELATIONSHIPS')) {

            section('RELATIONSHIP COVERAGE');

            var rel = new GlideRecordSecure('cmdb_rel_ci');

            if (!rel.isValid())
                throw 'Relationship table unavailable';

            requireField(rel, 'parent');
            requireField(rel, 'child');
            requireField(rel, 'type');

            var q = rel.addQuery(
                'parent', 'IN', ids.join(','));

            q.addOrCondition(
                'child', 'IN', ids.join(','));

            rel.setLimit(REL_LIMIT + 1);
            rel.query();

            var linked = {};
            var n = 0;
            var defects = 0;

            while (rel.next()) {

                if (++n > REL_LIMIT)
                    break;

                var a = read(rel, 'parent');
                var b = read(rel, 'child');
                var t = read(rel, 'type');

                if (!a || !b || !t || a === b) {

                    defects++;
                    continue;
                }

                linked[':' + a] = true;
                linked[':' + b] = true;
            }

            if (n > REL_LIMIT) {

                print('STOP: More than 500 relationships; narrow CI_IDS.');

                summary.push(
                    'Relationship coverage: N/A (cap reached)');

            } else {

                var covered = 0;

                for (var i = 0; i < rows.length; i++) {

                    if (linked[':' + rows[i].id]) {

                        covered++;

                    } else {

                        print(label(rows[i]) +
                            ' sys_id=' + rows[i].id +
                            ' no visible usable link');
                    }
                }

                print('Linked: ' + covered + '/' +
                    rows.length);

                print('Blank/self-link defects: ' + defects);

                summary.push('Visible link coverage proxy: ' +
                    pct(covered, rows.length));
            }
        }

        // Step 6: CI Data Accuracy and Attribute Validation

        if (check('ACCURACY')) {

            section('ACCURACY REVIEW CANDIDATES');

            var flagged = 0;

            for (var i = 0; i < rows.length; i++) {

                var r = rows[i];
                var issues = [];

                if (!r.os)
                    issues.push('OS missing');

                if (r.cpu_count === null)
                    issues.push('CPU field unavailable');

                else if (!(Number(r.cpu_count) > 0))
                    issues.push('CPU missing/nonpositive');

                if (r.ram === null)
                    issues.push('RAM field unavailable');

                else if (!(Number(r.ram) > 0))
                    issues.push('RAM missing/nonpositive');

                if (issues.length) {

                    flagged++;

                    print(label(r) +
                        ' sys_id=' + r.id +
                        ': ' + issues.join(', '));
                }
            }

            print('Records requiring review: ' + flagged);

            print('Accuracy score: N/A (compare with authoritative source)');

            summary.push('Accuracy review candidates: ' +
                flagged);
        }

        // Consolidated CMDB Health Validation and Reporting

        if (MODE === 'ALL') {

            section('SUMMARY');

            for (var i = 0; i < summary.length; i++)
                print(summary[i]);
        }

        print('DONE: Read-only checks completed.');

    } catch (e) {

        // Script Execution Error Handling

        gs.print('STOP: ' + e);
    }

})();
