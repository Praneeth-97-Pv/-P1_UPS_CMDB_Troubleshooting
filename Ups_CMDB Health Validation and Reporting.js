//CMDB Health Validation and Reporting //
var MODE = 'ALL';
var CI_IDS = '';
var LIMIT = 5;
var REL_LIMIT = 500;
var DAYS = 30;

var gr = new GlideRecordSecure('cmdb_ci_server');
gr.addQuery('operational_status', '1');

if (CI_IDS) {
    gr.addQuery('sys_id', 'IN', CI_IDS);
}

gr.orderBy('sys_id');
gr.setLimit(LIMIT);
gr.query();

var total = 0;
var complete = 0;
var fresh = 0;
var accuracyIssues = 0;
var duplicateGroups = 0;
var linkedCount = 0;

var ids = [];
var groups = {};
var linked = {};

var cutoff = new GlideDateTime();
cutoff.addDaysUTC(-DAYS);

var required = [
    'name', 'ip_address', 'os',
    'support_group', 'operational_status'
];

var duplicateFields = [
    'name', 'ip_address', 'serial_number'
];

// CI data quality assessment

while (gr.next()) {

    total++;
    ids.push(gr.getUniqueValue());

    // Completeness
    var isComplete = true;

    for (var i = 0; i < required.length; i++) {
        if (!gr.getValue(required[i])) {
            isComplete = false;
        }
    }

    if (isComplete)
        complete++;

    // Duplicate detection
    for (var j = 0; j < duplicateFields.length; j++) {

        var value = gr.getValue(duplicateFields[j]);

        if (value) {

            value = value.trim().toLowerCase();

            if (!value)
                continue;

            var key = duplicateFields[j] + '=' + value;

            groups[key] = (groups[key] || 0) + 1;
        }
    }

    // Discovery freshness
    var discovered = gr.getValue('last_discovered');

    if (discovered &&
        new GlideDateTime(discovered).getNumericValue()
        >= cutoff.getNumericValue()) {

        fresh++;
    }

    // Accuracy review
    if (!gr.getValue('os') ||
        !(Number(gr.getValue('cpu_count')) > 0) ||
        !(Number(gr.getValue('ram')) > 0)) {

        accuracyIssues++;
    }
}

// Count duplicate candidate groups

for (var key in groups) {

    if (groups.hasOwnProperty(key) && groups[key] > 1) {
        duplicateGroups++;
    }
}

// Relationship coverage

var coverageAvailable = true;

if (ids.length > 0) {

    var rel = new GlideRecordSecure('cmdb_rel_ci');

    var condition = rel.addQuery('parent', 'IN', ids.join(','));
    condition.addOrCondition('child', 'IN', ids.join(','));

    rel.setLimit(REL_LIMIT + 1);
    rel.query();

    var processed = 0;

    while (rel.next()) {

        processed++;

        if (processed > REL_LIMIT) {
            coverageAvailable = false;
            break;
        }

        var parent = rel.getValue('parent');
        var child = rel.getValue('child');
        var type = rel.getValue('type');

        if (parent && child && type && parent !== child) {

            linked[parent] = true;
            linked[child] = true;
        }
    }

    for (var k = 0; k < ids.length; k++) {

        if (linked[ids[k]])
            linkedCount++;
    }
}

// Calculate percentage

function percentage(count) {
    return total ?
        (count / total * 100).toFixed(1) + '%' : 'N/A';
}

// Consolidated CMDB health summary

gs.print('=== SUMMARY ===');

if (total === 0) {

    gs.print('STOP: No operational servers found.');

} else {

    gs.print('Completeness: ' + percentage(complete));

    gs.print('Duplicate key groups (not confirmed duplicates): '
        + duplicateGroups);

    gs.print('Recent discovery evidence: ' + percentage(fresh));

    gs.print('Visible link coverage proxy: ' +
        (coverageAvailable ? percentage(linkedCount) :
        'N/A (relationship limit exceeded)'));

    gs.print('Accuracy review candidates: ' + accuracyIssues);

    gs.print('DONE: Read-only checks completed.');
}
