const jwt = require('jsonwebtoken')
const { User } = require('../models')

exports.sign = u => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '8h' })

exports.auth = async (req, res, next) => {
  try {
    const h = req.headers.authorization || ''
    if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Sign in required.' })
    const p = jwt.verify(h.slice(7), process.env.JWT_SECRET)
    const u = await User.findById(p.id)
    if (!u || u.status === 'suspended') return res.status(401).json({ error: 'Account unavailable.' })
    req.user = u; next()
  } catch { res.status(401).json({ error: 'Session expired. Sign in again.' }) }
}
// Role-based access control
exports.allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Your role cannot access this resource.' })
