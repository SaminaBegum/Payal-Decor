const crmModel = require("../models/crmModel");

const getAllLeads = async (filters) => {
  return await crmModel.getAllLeads(filters);
};

const getLeadById = async (id) => {
  return await crmModel.getLeadById(id);
};

const createLead = async (leadData) => {
  return await crmModel.createLead(leadData);
};

const updateLead = async (id, leadData) => {
  return await crmModel.updateLead(id, leadData);
};

const updateLeadStatus = async (id, statusValue) => {
  return await crmModel.updateLeadStatus(id, statusValue);
};

const deleteLead = async (id) => {
  return await crmModel.deleteLead(id);
};

const syncLeads = async (leadsArray) => {
  return await crmModel.syncLeads(leadsArray);
};

const getCustomers = async () => {
  return await crmModel.getCustomers();
};

module.exports = {
  getAllLeads,
  getLeadById,
  createLead,
  updateLead,
  updateLeadStatus,
  deleteLead,
  syncLeads,
  getCustomers,
};
