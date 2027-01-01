class APIFeatures {
  constructor(query, queryString) {
    this.query = query; // la requête Mongoose (ex: Service.find())
    this.queryString = queryString; // req.query (les params de l'URL)
  }

  filter() {
  const queryObj = { ...this.queryString };
  const excludedFields = ['page', 'sort', 'limit', 'fields'];
  excludedFields.forEach((field) => delete queryObj[field]);

  // Convertit récursivement les strings numériques en vrais Number,
  // et retire les opérateurs Mongo envoyés tels quels (?name[$where]=...) : injection NoSQL
  const convertNumbers = (obj) => {
    Object.keys(obj).forEach((key) => {
      if (key.startsWith('$')) {
        delete obj[key];
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        convertNumbers(obj[key]);
      } else if (!isNaN(obj[key]) && obj[key] !== '') {
        obj[key] = Number(obj[key]);
      }
    });
  };
  convertNumbers(queryObj);

  // Convertit { price: { gte: 40 } } en { price: { $gte: 40 } }
  let queryStr = JSON.stringify(queryObj);
  queryStr = queryStr.replace(
    /\b(gte|gt|lte|lt)\b/g,
    (match) => `$${match}`
  );

  this.query = this.query.find(JSON.parse(queryStr));
  return this;
}

  sort() {
    if (this.queryString.sort) {
      const sortBy = this.queryString.sort.split(',').join(' ');
      this.query = this.query.sort(sortBy);
    } else {
      this.query = this.query.sort('-createdAt'); // tri par défaut : plus récent d'abord
    }
    return this;
  }

  limitFields() {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(',').join(' ');
      this.query = this.query.select(fields);
    } else {
      this.query = this.query.select('-__v'); // exclut __v par défaut
    }
    return this;
  }

  paginate() {
    const page = this.queryString.page * 1 || 1;
    const limit = this.queryString.limit * 1 || 100;
    const skip = (page - 1) * limit;

    this.query = this.query.skip(skip).limit(limit);
    return this;
  }
}

module.exports = APIFeatures;