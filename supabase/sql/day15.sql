-- Run once: lets officers read the full case history for reports
create policy officer_history on history for select using (is_officer());
