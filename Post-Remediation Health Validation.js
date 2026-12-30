//Post-Remediation Health Validation - Scripts //
var CI_IDS = '';
var LIMIT = 5;
var DAYS = 30;

var gr = new GlideRecordSecure('cmdb_ci_server');
gr.addQuery('operational_status', '1');

if (CI_IDS)
    gr.addQuery('sys_id', 'IN', CI_IDS);

gr.orderBy('sys_id');
gr.setLimit(LIMIT);
gr.query();

var total = 0;
var complete = 0;
var fresh = 0;
var duplicates = 0;
var accuracy = 0;
var linked = 0;

var ids = [];
var groups = {};
var relationships = {};
var processed = 0;

var cutoff = new GlideDateTime();
cutoff.addDaysUTC(-DAYS);

while (gr.next()) {

    total++;
    ids.push(gr.getUniqueValue());

    // Completeness validation
    if (gr.getValue('name') &&
        gr.getValue('ip_address') &&
        gr.getValue('os') &&
        gr.getValue('support_group') &&
        gr.getValue('operational_status')) {

        complete++;
    }

    // Duplicate validation
    var fields = ['name', 'ip_address', 'serial_number'];

    for (var i = 0; i < fields.length; i++) {

        var value = gr.getValue(fields[i]);

        if (value && value.trim()) {

            var key = fields[i] + '=' +
                value.trim().toLowerCase();

            groups[key] = (groups[key] || 0) + 1;
        }
    }

    // Discovery freshness validation
    var discovered = gr.getValue('last_discovered');

    if (discovered &&
        new GlideDateTime(discovered).getNumericValue()
        >= cutoff.getNumericValue()) {

        fresh++;
    }

    // Accuracy validation
    if (!gr.getValue('os') ||
        !(Number(gr.getValue('cpu_count')) > 0) ||
        !(Number(gr.getValue('ram')) > 0)) {

        accuracy++;
    }
}

// Count duplicate groups
for (var key in groups) {

    if (groups.hasOwnProperty(key) && groups[key] > 1)
        duplicates++;
}

// Relationship validation
if (ids.length > 0) {

    var rel = new GlideRecordSecure('cmdb_rel_ci');

    var q = rel.addQuery('parent', 'IN', ids.join(','));
    q.addOrCondition('child', 'IN', ids.join(','));

    rel.setLimit(501);
    rel.query();

    while (rel.next()) {

        if (++processed > 500)
            break;

        var parent = rel.getValue('parent');
        var child = rel.getValue('child');
        var type = rel.getValue('type');

        if (parent && child && type && parent !== child) {

            relationships[parent] = true;
            relationships[child] = true;
        }
    }

    for (var j = 0; j < ids.length; j++) {

        if (relationships[ids[j]])
            linked++;
    }
}

// Percentage calculation
function percentage(value) {

    return total ?
        (value / total * 100).toFixed(1) + '%' : 'N/A';
}

// Post-remediation summary
gs.print('=== SUMMARY ===');

if (total === 0) {

    gs.print('STOP: No operational servers found.');

} else {

    gs.print('Completeness: ' + percentage(complete));

    gs.print('Duplicate key groups (not confirmed duplicates): '
        + duplicates);

    gs.print('Recent discovery evidence: ' + percentage(fresh));

    gs.print('Visible link coverage proxy: ' +
        (processed > 500 ? 'N/A (limit exceeded)' :
        percentage(linked)));

    gs.print('Accuracy review candidates: ' + accuracy);

    gs.print('DONE: Read-only checks completed.');
}
